"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";

export type UpdateState = { ok?: boolean; error?: string; conflict?: boolean };

const schema = z.object({
  id: z.coerce.number().int().positive(),
  status: z.enum(["not_started", "in_progress", "blocked", "done"]),
  progress: z.coerce.number().int().min(0).max(100),
  baseVersionAt: z.string(),
  force: z.string().optional(),
});

export async function updateWorkPackage(_prev: UpdateState, formData: FormData): Promise<UpdateState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期，请重新登录" };

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "参数不合法" };
  const { id, status, progress, baseVersionAt, force } = parsed.data;

  const wp = await prisma.workPackage.findUnique({ where: { id }, select: { projectId: true, assigneeId: true, code: true } });
  if (!wp || wp.code.startsWith("WP-") === false) return { error: "工作包不存在" };

  const membership = await projectRole(user.id, wp.projectId);
  if (!membership) return { error: "无权访问该项目" };

  const own = wp.assigneeId
    ? (await prisma.projectMember.findFirst({ where: { projectId: wp.projectId, userId: user.id } }))?.id === wp.assigneeId
    : false;
  if (!can(membership.role, "wp.changeStatus", { isOwner: own, isAdmin: user.isAdmin })) {
    return { error: "当前角色不能改该工作包状态" };
  }

  const statusRow = await prisma.wpStatus.findUnique({ where: { code: status } });
  if (!statusRow) return { error: "状态不存在" };

  // 状态与完成度一致性（03 §6 规则）
  if (status === "done" && progress < 100) return { error: "置为「已完成」时完成度必须为 100%" };
  if (status === "not_started" && progress > 0) return { error: "「未开始」的完成度必须为 0" };

  const updated = await prisma.workPackage.updateMany({
    where: { id, updatedAt: new Date(baseVersionAt), deletedAt: null },
    data: {
      statusId: statusRow.id,
      progress,
      completedAt: status === "done" ? new Date() : null,
    },
  });

  if (updated.count === 0) {
    if (force === "1") {
      await prisma.$transaction([
        prisma.workPackage.update({
          where: { id },
          data: { statusId: statusRow.id, progress, completedAt: status === "done" ? new Date() : null },
        }),
        prisma.auditLog.create({
          data: { actorId: user.id, action: "overwrite_save", targetType: "work_package", targetId: id, detail: "覆盖保存（乐观锁冲突）" },
        }),
      ]);
      revalidatePath(`/work-packages/${id}`);
      return { ok: true };
    }
    return { error: "该工作包已被他人修改，你的版本已过期", conflict: true };
  }

  await prisma.$transaction([
    prisma.activity.create({
      data: { projectId: wp.projectId, actorId: user.id, action: "wp.update", targetType: "work_package", targetId: id, summary: `状态改为${statusRow.name}，完成度 ${progress}%` },
    }),
    prisma.auditLog.create({
      data: { actorId: user.id, action: "update_work_package", targetType: "work_package", targetId: id, detail: `状态 ${status} / ${progress}%` },
    }),
  ]);

  revalidatePath(`/work-packages/${id}`);
  revalidatePath("/work-packages");
  return { ok: true };
}
