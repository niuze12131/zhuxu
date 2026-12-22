"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { setFlash } from "@/lib/flash";
import { syncAncestors, syncParentChain } from "@/lib/domain/wp-hierarchy";
import { getParentCandidates } from "@/lib/data/work-packages";
import { fmtMD } from "@/lib/format";
import { notifyWorkPackage } from "@/lib/notify/work-packages";
import { mentionedUserIds } from "@/lib/notify/mentions";
import { MAX_SIZE, asFile, isAllowedType, removeStored, saveFile } from "@/lib/storage";

export type UpdateState = { ok?: boolean; error?: string; conflict?: boolean };

const schema = z.object({
  id: z.coerce.number().int().positive(),
  subject: z.string().trim().min(2, "标题至少 2 个字").max(80),
  status: z.enum(["not_started", "in_progress", "blocked", "done"]),
  priorityCode: z.enum(["high", "mid", "low"]).optional().or(z.literal("")),
  // 父级：0 或空 = 顶层；可选（不传表示保持原父级）
  parentId: z.coerce.number().int().min(0).optional(),
  // 类型：阶段 / 任务 / 里程碑（创建后也可以改）
  typeCode: z.string().trim().min(1).optional(),
  assigneeId: z.coerce.number().int().min(0).default(0),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "开始日期格式不正确").optional().or(z.literal("")),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "截止日期格式不正确").optional().or(z.literal("")),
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

  const wp = await prisma.workPackage.findUnique({
    where: { id: d.id },
    select: {
      projectId: true, assigneeId: true, code: true, subject: true, parentId: true, typeId: true,
      statusId: true, progress: true, startDate: true, dueDate: true,
      status: { select: { name: true } },
      assignee: { select: { userId: true, user: { select: { name: true } } } },
      type: { select: { code: true } },
    },
  });
  if (!wp || !wp.code.startsWith("WP-")) return { error: "工作包不存在" };

  const membership = await projectRole(user.id, wp.projectId);
  if (!membership) return { error: "无权访问该项目" };

  // 属性编辑：项目内项目经理与成员都可以改，只读观察者不行
  if (!user.isAdmin && membership.role === "viewer") {
    return { error: "只读观察者不能修改工作包" };
  }

  // 阶段可以暂不排期：两个都空 = 未排期；只填一个则要求补全
  if (!d.startDate && d.dueDate) return { error: "填了截止日期就要填开始日期" };
  if (d.startDate && !d.dueDate) return { error: "填了开始日期就要填截止日期" };
  if (d.startDate && d.dueDate && d.dueDate < d.startDate) return { error: "截止日期不能早于开始日期" };

  // 完成度与状态自动对齐：100% 视为完成；有进度但状态还是未开始，自动转进行中
  let effectiveStatus = d.status;
  if (d.progress >= 100) effectiveStatus = "done";
  else if (d.status === "done") return { error: "置为「已完成」时完成度必须为 100%" };
  else if (d.status === "not_started" && d.progress > 0) effectiveStatus = "in_progress";

  const statusRow = await prisma.wpStatus.findUnique({ where: { code: effectiveStatus }, select: { id: true, name: true } });
  if (!statusRow) return { error: "状态不存在" };

  const priority = d.priorityCode
    ? await prisma.priority.findUnique({ where: { code: d.priorityCode }, select: { id: true } })
    : null;

  // 类型变更：里程碑不带优先级（与新建保持一致）
  let nextTypeId: number | undefined;
  if (d.typeCode) {
    const t = await prisma.wpType.findUnique({ where: { code: d.typeCode }, select: { id: true } });
    if (!t) return { error: "类型不存在，请先在平台设置里维护字典" };
    if (t.id !== wp.typeId) nextTypeId = t.id;
  }
  const effectiveTypeCode = d.typeCode ?? wp.type.code;

  let assigneeId: number | null = null;
  if (d.assigneeId > 0) {
    const m = await prisma.projectMember.findFirst({ where: { id: d.assigneeId, projectId: wp.projectId }, select: { id: true } });
    if (!m) return { error: "负责人不在该项目成员中" };
    assigneeId = m.id;
  }

  // 父级变更：允许把已有工作包挂到别的父级下，或移出成为顶层。
  // 候选复用 getParentCandidates（已排除自己与自己的后代），防止成环。
  let nextParentId: number | null | undefined;
  if (d.parentId !== undefined) {
    const wanted = d.parentId > 0 ? d.parentId : null;
    if (wanted !== (wp.parentId ?? null)) {
      if (wanted !== null) {
        const candidates = await getParentCandidates(wp.projectId, d.id);
        if (!candidates.some((c) => c.id === wanted)) {
          return { error: "父工作包不可用：不存在、不属于本项目，或会形成循环" };
        }
      }
      nextParentId = wanted;
    }
  }

  const data = {
    subject: d.subject,
    ...(nextParentId !== undefined ? { parentId: nextParentId } : {}),
    ...(nextTypeId !== undefined ? { typeId: nextTypeId } : {}),
    statusId: statusRow.id,
    priorityId: effectiveTypeCode === "milestone" ? null : (priority?.id ?? null),
    assigneeId,
    startDate: d.startDate ? new Date(`${d.startDate}T00:00:00+08:00`) : null,
    dueDate: d.dueDate ? new Date(`${d.dueDate}T00:00:00+08:00`) : null,
    estimatedHours: d.estimatedHours === "" || d.estimatedHours === undefined ? null : Number(d.estimatedHours),
    progress: d.progress,
    completedAt: effectiveStatus === "done" ? new Date() : null,
  };

  const oldWp = wp;
  const actor = user;

  async function notifyChanges() {
    const final = await prisma.workPackage.findUnique({
      where: { id: d.id },
      select: {
        code: true, subject: true, statusId: true, progress: true, startDate: true, dueDate: true,
        status: { select: { name: true } },
        assignee: { select: { userId: true, user: { select: { name: true } } } },
      },
    });
    if (!final) return;

    const changes: string[] = [];
    if (final.statusId !== oldWp.statusId) changes.push(`状态：${oldWp.status.name} → ${final.status.name}`);
    if (final.progress !== oldWp.progress) changes.push(`进度：${oldWp.progress}% → ${final.progress}%`);
    if ((final.startDate?.getTime() ?? null) !== (oldWp.startDate?.getTime() ?? null)) {
      changes.push(`开始日期：${fmtMD(oldWp.startDate)} → ${fmtMD(final.startDate)}`);
    }
    if ((final.dueDate?.getTime() ?? null) !== (oldWp.dueDate?.getTime() ?? null)) {
      changes.push(`截止日期：${fmtMD(oldWp.dueDate)} → ${fmtMD(final.dueDate)}`);
    }
    const assigneeChanged = (final.assignee?.userId ?? null) !== (oldWp.assignee?.userId ?? null);
    if (assigneeChanged) {
      changes.push(`负责人：${oldWp.assignee?.user.name ?? "未指派"} → ${final.assignee?.user.name ?? "未指派"}`);
    }
    if (changes.length === 0) return;

    await notifyWorkPackage({
      wpId: d.id,
      actorId: actor.id,
      kind: assigneeChanged ? "assign" : "status",
      title: assigneeChanged
        ? `工作包指派：${final.code} ${final.subject}`
        : `工作包更新：${final.code} ${final.subject}`,
      body: changes.join("\n"),
    });
  }

  const updated = await prisma.workPackage.updateMany({
    where: { id: d.id, updatedAt: new Date(d.baseVersionAt), deletedAt: null },
    data,
  });

  if (updated.count === 0) {
    if (d.force === "1") {
      await prisma.$transaction(async (tx) => {
        await tx.workPackage.update({ where: { id: d.id }, data });
        await tx.auditLog.create({
          data: { actorId: user.id, action: "overwrite_save", targetType: "work_package", targetId: d.id, detail: "覆盖保存（乐观锁冲突）" },
        });
        await syncAncestors(tx, d.id, user.id);
        await syncParentChain(tx, d.id, user.id);
        if (nextParentId !== undefined) await syncParentChain(tx, wp.parentId ?? null, user.id);
      });
      await notifyChanges();
      revalidatePath(`/work-packages/${d.id}`);
      await setFlash("ok", "已覆盖保存");
      return { ok: true };
    }
    return { error: "该工作包已被他人修改，你的版本已过期", conflict: true };
  }

  await prisma.$transaction(async (tx) => {
    // 父子双向同步：子级全完成 → 完成父级；子级重新出现未完成 → 重开父级
    await syncAncestors(tx, d.id, user.id);
    // 自己如果是父级：进度/状态跟子项回算（手改进度会被子项平均值覆盖）
    await syncParentChain(tx, d.id, user.id);
    // 改了父级的话，旧父级失去一个子项，也要重算（新父级已被上面的 syncAncestors 覆盖）
    if (nextParentId !== undefined) await syncParentChain(tx, wp.parentId ?? null, user.id);

    // 活动/审计里记录「最终落库」的进度与状态（父级可能刚被回算覆盖）
    const fresh = await tx.workPackage.findUnique({ where: { id: d.id }, select: { progress: true, status: { select: { name: true } } } });
    const finalStatus = fresh?.status.name ?? statusRow.name;
    const finalProgress = fresh?.progress ?? d.progress;
    await tx.activity.create({
      data: { projectId: wp.projectId, actorId: user.id, action: "wp.update", targetType: "work_package", targetId: d.id, summary: `更新工作包：${finalStatus} · ${finalProgress}%${nextParentId !== undefined ? " · 调整父级" : ""}${nextTypeId !== undefined ? " · 调整类型" : ""}` },
    });
    await tx.auditLog.create({
      data: { actorId: user.id, action: "update_work_package", targetType: "work_package", targetId: d.id, detail: `${d.subject} · ${finalStatus} / ${finalProgress}%` },
    });
  });

  await notifyChanges();
  revalidatePath(`/work-packages/${d.id}`);
  revalidatePath("/work-packages");
  await setFlash("ok", "工作包已保存");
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

/* ---------------- 备注（多条，可删除） ---------------- */

export type NoteState = { ok?: boolean; error?: string };

const NOTE_TEXT_MAX = 1000;
const stripNoteImages = (text: string) => text.replace(/!\[[^\]]*\]\([^)]*\)/g, "");

const noteSchema = z.object({
  wpId: z.coerce.number().int().positive(),
  body: z.string().trim().min(2, "备注至少 2 个字").max(20000, "备注内容过长")
    .refine((v) => stripNoteImages(v).length <= NOTE_TEXT_MAX, { message: `备注最多 ${NOTE_TEXT_MAX} 字` }),
});

export async function addWpNote(_prev: NoteState, formData: FormData): Promise<NoteState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const parsed = noteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };

  const wp = await prisma.workPackage.findUnique({
    where: { id: parsed.data.wpId },
    select: { projectId: true, note: true, code: true, subject: true },
  });
  if (!wp) return { error: "工作包不存在" };

  const m = await projectRole(user.id, wp.projectId);
  if (!m) return { error: "无权访问该项目" };
  if (!user.isAdmin && m.role === "viewer") return { error: "只读观察者不能写备注" };

  const isFirst = !(await prisma.comment.findFirst({ where: { wpId: parsed.data.wpId }, select: { id: true } }));

  await prisma.$transaction([
    prisma.comment.create({ data: { wpId: parsed.data.wpId, authorId: user.id, body: parsed.data.body } }),
    prisma.activity.create({
      data: { projectId: wp.projectId, actorId: user.id, action: "wp.note", targetType: "work_package", targetId: parsed.data.wpId, summary: "新增进展备注" },
    }),
  ]);

  if (isFirst) {
    await prisma.workPackage.update({ where: { id: parsed.data.wpId }, data: { note: null } });
  }

  // 评论通知：关注者 + 负责人 + 评论里 @ 到的项目成员；作者本人排除
  const mentioned = await mentionedUserIds(wp.projectId, parsed.data.body);
  const preview = stripNoteImages(parsed.data.body).replace(/\s+/g, " ").trim().slice(0, 300);
  await notifyWorkPackage({
    wpId: parsed.data.wpId,
    actorId: user.id,
    kind: "note",
    title: `${user.name} 添加了进展备注：${wp.code} ${wp.subject}`,
    body: preview || parsed.data.body.slice(0, 300),
    extraUserIds: mentioned,
  });

  revalidatePath(`/work-packages/${parsed.data.wpId}`);
  return { ok: true };
}

export async function deleteWpNote(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const id = Number(formData.get("noteId"));
  if (!id) return;

  const note = await prisma.comment.findUnique({ where: { id }, select: { wpId: true, authorId: true } });
  if (!note?.wpId) return;

  const wp = await prisma.workPackage.findUnique({ where: { id: note.wpId }, select: { projectId: true } });
  if (!wp) return;

  const m = await projectRole(user.id, wp.projectId);
  if (!m) { await setFlash("error", "无权访问该项目"); return; }
  if (!user.isAdmin && m.role === "viewer") { await setFlash("error", "只读观察者不能删除备注"); return; }
  if (note.authorId !== user.id && !user.isAdmin && m.role !== "pm") {
    await setFlash("error", "只有作者或项目经理可以删除备注");
    return;
  }

  await prisma.comment.delete({ where: { id } });
  await setFlash("ok", "备注已删除");
  revalidatePath(`/work-packages/${note.wpId}`);
}


/* ---------------- 备注内嵌图片 ---------------- */

type NoteImageState = { url?: string; error?: string };

const NOTE_IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
const NOTE_IMAGE_MAX_SIZE = 10 * 1024 * 1024;

export async function uploadNoteImage(formData: FormData): Promise<NoteImageState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const wpId = Number(formData.get("wpId"));
  const file = asFile(formData.get("file"));
  if (!wpId || !file || file.size === 0) return { error: "请选择图片" };
  if (file.size > NOTE_IMAGE_MAX_SIZE) return { error: "图片不能超过 10MB" };
  if (!NOTE_IMAGE_TYPES.has(file.type)) return { error: "仅支持 PNG / JPG / WebP / GIF" };

  const wp = await prisma.workPackage.findUnique({ where: { id: wpId }, select: { projectId: true, code: true } });
  if (!wp) return { error: "工作包不存在" };
  const m = await projectRole(user.id, wp.projectId);
  if (!m || !can(m.role, "wp.edit", { isAdmin: user.isAdmin })) return { error: "当前角色不能上传图片" };

  const stored = await saveFile(file);
  const att = await prisma.attachment.create({
    data: { wpId, filename: stored.name, mimeType: file.type, size: stored.size, storageKey: stored.key, kind: "note-image", uploadedBy: user.id },
    select: { id: true },
  });
  await prisma.auditLog.create({ data: { actorId: user.id, action: "upload_note_image", targetType: "work_package", targetId: wpId, detail: stored.name } });

  return { url: `/api/attachments/${att.id}?inline=1` };
}
