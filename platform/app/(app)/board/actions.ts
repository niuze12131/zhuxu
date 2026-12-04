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
