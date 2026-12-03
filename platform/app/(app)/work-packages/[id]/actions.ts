"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { MAX_SIZE, asFile, isAllowedType, removeStored, saveFile } from "@/lib/storage";

export type UpdateState = { ok?: boolean; error?: string; conflict?: boolean };

const schema = z.object({
  id: z.coerce.number().int().positive(),
  subject: z.string().trim().min(2, "标题至少 2 个字").max(80),
  description: z.string().trim().max(4000).optional(),
  status: z.enum(["not_started", "in_progress", "blocked", "done"]),
  priorityCode: z.enum(["high", "mid", "low"]).optional().or(z.literal("")),
  assigneeId: z.coerce.number().int().min(0).default(0),
  parentId: z.coerce.number().int().min(0).default(0),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "开始日期格式不正确"),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "截止日期格式不正确"),
  estimatedHours: z.coerce.number().min(0).max(9999).optional().or(z.literal("")),
  progress: z.coerce.number().int().min(0).max(100),
  baseVersionAt: z.string(),
  force: z.string().optional(),
});

export async function updateWorkPackage(_prev: UpdateState, formData: FormData): Promise<UpdateState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期，请重新登录" };

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const wp = await prisma.workPackage.findUnique({ where: { id: d.id }, select: { projectId: true, assigneeId: true, code: true } });
  if (!wp || !wp.code.startsWith("WP-")) return { error: "工作包不存在" };

  const membership = await projectRole(user.id, wp.projectId);
  if (!membership) return { error: "无权访问该项目" };

  const own = wp.assigneeId
    ? (await prisma.projectMember.findFirst({ where: { projectId: wp.projectId, userId: user.id } }))?.id === wp.assigneeId
    : false;
  if (!can(membership.role, "wp.edit", { isOwner: own, isAdmin: user.isAdmin })) {
    return { error: "当前角色不能编辑该工作包" };
  }

  if (d.dueDate < d.startDate) return { error: "截止日期不能早于开始日期" };
  if (d.status === "done" && d.progress < 100) return { error: "置为「已完成」时完成度必须为 100%" };
  if (d.status === "not_started" && d.progress > 0) return { error: "「未开始」的完成度必须为 0" };

  const statusRow = await prisma.wpStatus.findUnique({ where: { code: d.status }, select: { id: true, name: true } });
  if (!statusRow) return { error: "状态不存在" };

  const priority = d.priorityCode
    ? await prisma.priority.findUnique({ where: { code: d.priorityCode }, select: { id: true } })
    : null;

  let assigneeId: number | null = null;
  if (d.assigneeId > 0) {
    const m = await prisma.projectMember.findFirst({ where: { id: d.assigneeId, projectId: wp.projectId }, select: { id: true } });
    if (!m) return { error: "负责人不在该项目成员中" };
    assigneeId = m.id;
  }

  let parentId: number | null = null;
  if (d.parentId > 0) {
    const parent = await prisma.workPackage.findFirst({
      where: { id: d.parentId, projectId: wp.projectId, deletedAt: null },
      select: { id: true },
    });
    if (!parent) return { error: "父工作包不存在或不属于本项目" };
    // 防止形成环：父级不能是自己或自己的后代
    const all = await prisma.workPackage.findMany({ where: { projectId: wp.projectId, deletedAt: null }, select: { id: true, parentId: true } });
    const banned = new Set<number>([d.id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const w of all) {
        if (w.parentId && banned.has(w.parentId) && !banned.has(w.id)) { banned.add(w.id); changed = true; }
      }
    }
    if (banned.has(d.parentId)) return { error: "父工作包不能是自己或自己的子项" };
    parentId = d.parentId;
  }

  const data = {
    subject: d.subject,
    parentId,
    description: d.description || null,
    statusId: statusRow.id,
    priorityId: priority?.id ?? null,
    assigneeId,
    startDate: new Date(`${d.startDate}T00:00:00+08:00`),
    dueDate: new Date(`${d.dueDate}T00:00:00+08:00`),
    estimatedHours: d.estimatedHours === "" || d.estimatedHours === undefined ? null : Number(d.estimatedHours),
    progress: d.progress,
    completedAt: d.status === "done" ? new Date() : null,
  };

  const updated = await prisma.workPackage.updateMany({
    where: { id: d.id, updatedAt: new Date(d.baseVersionAt), deletedAt: null },
    data,
  });

  if (updated.count === 0) {
    if (d.force === "1") {
      await prisma.$transaction([
        prisma.workPackage.update({ where: { id: d.id }, data }),
        prisma.auditLog.create({
          data: { actorId: user.id, action: "overwrite_save", targetType: "work_package", targetId: d.id, detail: "覆盖保存（乐观锁冲突）" },
        }),
      ]);
      revalidatePath(`/work-packages/${d.id}`);
      return { ok: true };
    }
    return { error: "该工作包已被他人修改，你的版本已过期", conflict: true };
  }

  await prisma.$transaction([
    prisma.activity.create({
      data: { projectId: wp.projectId, actorId: user.id, action: "wp.update", targetType: "work_package", targetId: d.id, summary: `更新工作包：${statusRow.name} · ${d.progress}%` },
    }),
    prisma.auditLog.create({
      data: { actorId: user.id, action: "update_work_package", targetType: "work_package", targetId: d.id, detail: `${d.subject} · ${statusRow.name} / ${d.progress}%` },
    }),
  ]);

  revalidatePath(`/work-packages/${d.id}`);
  revalidatePath("/work-packages");
  return { ok: true };
}

/* ---------------- 附件 ---------------- */

export type AttachmentState = { ok?: boolean; error?: string; message?: string };

export async function uploadWpAttachment(_prev: AttachmentState, formData: FormData): Promise<AttachmentState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const wpId = Number(formData.get("wpId"));
  const file = asFile(formData.get("file"));
  if (!wpId || !file || file.size === 0) return { error: "请选择文件" };
  if (file.size > MAX_SIZE) return { error: "文件不能超过 5MB" };
  if (!isAllowedType(file)) return { error: "不支持的文件类型（pdf/docx/xlsx/png/jpg/txt/md）" };

  const wp = await prisma.workPackage.findUnique({ where: { id: wpId }, select: { projectId: true, code: true } });
  if (!wp) return { error: "工作包不存在" };
  const m = await projectRole(user.id, wp.projectId);
  if (!m) return { error: "无权访问该项目" };
  if (!can(m.role, "wp.edit", { isAdmin: user.isAdmin })) return { error: "当前角色不能上传附件" };

  const stored = await saveFile(file);
  await prisma.$transaction([
    prisma.attachment.create({
      data: { wpId, filename: stored.name, mimeType: file.type || "application/octet-stream", size: stored.size, storageKey: stored.key, uploadedBy: user.id },
    }),
    prisma.activity.create({ data: { projectId: wp.projectId, actorId: user.id, action: "wp.attachment", targetType: "work_package", targetId: wpId, summary: `上传附件：${stored.name}` } }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "upload_attachment", targetType: "work_package", targetId: wpId, detail: stored.name } }),
  ]);

  revalidatePath(`/work-packages/${wpId}`);
  return { ok: true, message: `已上传 ${stored.name}` };
}

export async function deleteWpAttachment(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const id = Number(formData.get("attachmentId"));
  if (!id) return;

  const att = await prisma.attachment.findUnique({ where: { id }, select: { wpId: true, storageKey: true, uploadedBy: true } });
  if (!att?.wpId) return;
  const wp = await prisma.workPackage.findUnique({ where: { id: att.wpId }, select: { projectId: true } });
  if (!wp) return;
  const m = await projectRole(user.id, wp.projectId);
  if (!m) return;
  const canDelete = att.uploadedBy === user.id || can(m.role, "wp.edit", { isAdmin: user.isAdmin });
  if (!canDelete) return;

  await prisma.attachment.delete({ where: { id } });
  await removeStored(att.storageKey);
  revalidatePath(`/work-packages/${att.wpId}`);
}

/* ---------------- 工时 ---------------- */

export type TimeState = { ok?: boolean; error?: string };

const timeSchema = z.object({
  wpId: z.coerce.number().int().positive(),
  hours: z.coerce.number().min(0.25, "单次至少 0.25 小时").max(24, "单次最多 24 小时"),
  spentOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "请选择日期"),
  note: z.string().trim().max(200).optional(),
});

export async function addTimeEntry(_prev: TimeState, formData: FormData): Promise<TimeState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const parsed = timeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const wp = await prisma.workPackage.findUnique({ where: { id: d.wpId }, select: { projectId: true } });
  if (!wp) return { error: "工作包不存在" };
  const m = await projectRole(user.id, wp.projectId);
  if (!m) return { error: "无权访问该项目" };

  await prisma.$transaction([
    prisma.timeEntry.create({
      data: { projectId: wp.projectId, wpId: d.wpId, userId: user.id, hours: d.hours, spentOn: new Date(`${d.spentOn}T00:00:00+08:00`), note: d.note || null },
    }),
    prisma.activity.create({ data: { projectId: wp.projectId, actorId: user.id, action: "wp.time", targetType: "work_package", targetId: d.wpId, summary: `登记工时 ${d.hours}h` } }),
  ]);

  revalidatePath(`/work-packages/${d.wpId}`);
  return { ok: true };
}

export async function deleteTimeEntry(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const id = Number(formData.get("entryId"));
  if (!id) return;

  const entry = await prisma.timeEntry.findUnique({ where: { id }, select: { wpId: true, userId: true, projectId: true } });
  if (!entry) return;
  const m = await projectRole(user.id, entry.projectId);
  if (!m) return;
  if (entry.userId !== user.id && !can(m.role, "member.manage", { isAdmin: user.isAdmin })) return;

  await prisma.timeEntry.delete({ where: { id } });
  revalidatePath(`/work-packages/${entry.wpId}`);
}
