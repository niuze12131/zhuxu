"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { setFlash } from "@/lib/flash";

const NEXT: Record<string, string> = { not_started: "in_progress", blocked: "in_progress", in_progress: "done" };

export async function advanceStatus(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const id = Number(formData.get("id"));
  const wp = await prisma.workPackage.findUnique({ where: { id }, select: { projectId: true, status: { select: { code: true } }, assigneeId: true, code: true } });
  if (!wp) { await setFlash("error", "工作包不存在"); return; }

  const m = await projectRole(user.id, wp.projectId);
  if (!m) { await setFlash("error", "无权访问该项目"); return; }
  const member = await prisma.projectMember.findFirst({ where: { projectId: wp.projectId, userId: user.id }, select: { id: true } });
  const own = !!wp.assigneeId && member?.id === wp.assigneeId;
  if (!can(m.role, "wp.changeStatus", { isAdmin: user.isAdmin, isOwner: own })) { await setFlash("error", "当前角色不能推进该工作包"); return; }

  const nextCode = NEXT[wp.status.code];
  if (!nextCode) { await setFlash("error", "该状态无法继续推进"); return; }
  const next = await prisma.wpStatus.findUnique({ where: { code: nextCode } });
  if (!next) return;

  await prisma.$transaction([
    prisma.workPackage.update({
      where: { id },
      data: { statusId: next.id, progress: nextCode === "done" ? 100 : Math.max(10, 0), completedAt: nextCode === "done" ? new Date() : null },
    }),
    prisma.activity.create({ data: { projectId: wp.projectId, actorId: user.id, action: "wp.advance", targetType: "work_package", targetId: id, summary: `${wp.code} 推进为「${next.name}」` } }),
  ]);
  revalidatePath("/board");
}

/** 拖拽改状态：目标列即目标状态 */
export async function moveCard(id: number, statusCode: string): Promise<{ ok?: boolean; error?: string }> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const wp = await prisma.workPackage.findUnique({
    where: { id },
    select: { projectId: true, code: true, assigneeId: true, progress: true, status: { select: { code: true, name: true } } },
  });
  if (!wp || !wp.code.startsWith("WP-")) return { error: "工作包不存在" };
  if (wp.status.code === statusCode) return { ok: true };

  const m = await projectRole(user.id, wp.projectId);
  if (!m) return { error: "无权访问该项目" };
  const member = await prisma.projectMember.findFirst({ where: { projectId: wp.projectId, userId: user.id }, select: { id: true } });
  const own = !!wp.assigneeId && member?.id === wp.assigneeId;
  if (!can(m.role, "wp.changeStatus", { isAdmin: user.isAdmin, isOwner: own })) {
    return { error: "当前角色不能改该工作包状态" };
  }

  const next = await prisma.wpStatus.findUnique({ where: { code: statusCode }, select: { id: true, name: true } });
  if (!next) return { error: "目标状态不存在" };

  const progress = statusCode === "done" ? 100 : statusCode === "not_started" ? 0 : wp.progress;

  await prisma.$transaction([
    prisma.workPackage.update({
      where: { id },
      data: { statusId: next.id, progress, completedAt: statusCode === "done" ? new Date() : null },
    }),
    prisma.activity.create({
      data: {
        projectId: wp.projectId, actorId: user.id, action: "wp.move", targetType: "work_package", targetId: id,
        summary: `${wp.code} ${wp.status.name} → ${next.name}`,
      },
    }),
  ]);

  revalidatePath("/board");
  return { ok: true };
}
