"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { syncAncestors, syncParentChain } from "@/lib/domain/wp-hierarchy";
import { notifyWorkPackage } from "@/lib/notify/work-packages";

/** 拖拽改状态：目标列即目标状态 */
export async function moveCard(id: number, statusCode: string): Promise<{ ok?: boolean; error?: string }> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const wp = await prisma.workPackage.findUnique({
    where: { id },
    select: { projectId: true, code: true, subject: true, assigneeId: true, progress: true, status: { select: { code: true, name: true } } },
  });
  if (!wp || !wp.code.startsWith("WP-")) return { error: "工作包不存在" };
  if (wp.status.code === statusCode) return { ok: true };

  const m = await projectRole(user.id, wp.projectId);
  if (!m) return { error: "无权访问该项目" };
  // 看板口径：项目内项目经理与成员都可以改任意卡片状态；观察者不可
  if (!user.isAdmin && m.role === "viewer") return { error: "只读观察者不能改状态" };

  const next = await prisma.wpStatus.findUnique({ where: { code: statusCode }, select: { id: true, name: true } });
  if (!next) return { error: "目标状态不存在" };

  const progress = statusCode === "done" ? 100 : statusCode === "not_started" ? 0 : wp.progress;

  await prisma.$transaction(async (tx) => {
    await tx.workPackage.update({
      where: { id },
      data: { statusId: next.id, progress, completedAt: statusCode === "done" ? new Date() : null },
    });
    await tx.activity.create({
      data: {
        projectId: wp.projectId, actorId: user.id, action: "wp.move", targetType: "work_package", targetId: id,
        summary: `${wp.code} ${wp.status.name} → ${next.name}`,
      },
    });
    await syncAncestors(tx, id, user.id);
    await syncParentChain(tx, id, user.id);
  });

  const parts = [`状态：${wp.status.name} → ${next.name}`];
  if (progress !== wp.progress) parts.push(`进度：${wp.progress}% → ${progress}%`);
  await notifyWorkPackage({
    wpId: id,
    actorId: user.id,
    kind: "status",
    title: `工作包更新：${wp.code} ${wp.subject}`,
    body: parts.join("\n"),
  });

  revalidatePath("/board");
  return { ok: true };
}
