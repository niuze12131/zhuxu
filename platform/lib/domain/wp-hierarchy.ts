import type { Prisma } from "@prisma/client";

/**
 * 子工作包全部完成 → 父工作包自动完成。
 * 递归向上：父级完成后，若其兄弟也全部完成，继续标记祖父级。
 */
export async function completeParentsIfAllChildrenDone(
  tx: Prisma.TransactionClient,
  wpId: number,
  actorId: number,
): Promise<number[]> {
  const completed: number[] = [];
  let currentId = wpId;

  for (let depth = 0; depth < 10; depth++) {
    const wp = await tx.workPackage.findUnique({
      where: { id: currentId },
      select: { id: true, code: true, parentId: true, projectId: true, status: { select: { code: true } } },
    });
    if (!wp?.parentId) break;

    const parent = await tx.workPackage.findUnique({
      where: { id: wp.parentId },
      select: { id: true, code: true, status: { select: { code: true } }, parentId: true, projectId: true },
    });
    if (!parent) break;
    if (parent.status.code === "done") break; // 已经是完成态，不再向上

    const siblings = await tx.workPackage.findMany({
      where: { parentId: parent.id, deletedAt: null },
      select: { progress: true, status: { select: { code: true } } },
    });
    if (siblings.length === 0) break;
    // 完成口径：状态为已完成，或进度已到 100%
    const isDone = (s: { progress: number; status: { code: string } }) => s.status.code === "done" || s.progress >= 100;
    if (!siblings.every(isDone)) break;

    const doneStatus = await tx.workPackage.findFirst({ where: { status: { code: "done" } }, select: { statusId: true } });
    const doneStatusId = doneStatus?.statusId ?? (await tx.wpStatus.findUnique({ where: { code: "done" }, select: { id: true } }))?.id;
    if (!doneStatusId) break;

    await tx.workPackage.update({
      where: { id: parent.id },
      data: { statusId: doneStatusId, progress: 100, completedAt: new Date() },
    });
    await tx.activity.create({
      data: {
        projectId: parent.projectId,
        actorId,
        action: "wp.auto_complete",
        targetType: "work_package",
        targetId: parent.id,
        summary: `${parent.code} 的子工作包全部完成，自动置为已完成`,
      },
    });

    completed.push(parent.id);
    currentId = parent.id;
  }

  return completed;
}
