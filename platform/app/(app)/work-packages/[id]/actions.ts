"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";

export type UpdateState = { ok?: boolean; error?: string; conflict?: boolean };

const schema = z.object({
  id: z.coerce.number().int().positive(),
  subject: z.string().trim().min(2, "标题至少 2 个字").max(80),
  description: z.string().trim().max(4000).optional(),
  status: z.enum(["not_started", "in_progress", "blocked", "done"]),
  priorityCode: z.enum(["high", "mid", "low"]).optional().or(z.literal("")),
  assigneeId: z.coerce.number().int().min(0).default(0),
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

  const data = {
    subject: d.subject,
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
