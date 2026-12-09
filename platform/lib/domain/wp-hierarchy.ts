import type { Prisma } from "@prisma/client";
import { latestCompletedAt } from "./wp-completion";

/**
 * 父子状态双向同步：
 * - 子级全部完成 → 逐级把父级置为已完成；
 * - 父级已完成但出现未完成子级（新增/重开）→ 逐级重新打开，进度按完成比例回算。
 */
export async function syncAncestors(tx: Prisma.TransactionClient, wpId: number, actorId: number): Promise<void> {
  const statusRows = await tx.wpStatus.findMany({ where: { code: { in: ["done", "in_progress"] } }, select: { code: true, id: true } });
  const doneStatusId = statusRows.find((s) => s.code === "done")?.id;
  const inProgressStatusId = statusRows.find((s) => s.code === "in_progress")?.id;
  if (!doneStatusId || !inProgressStatusId) return;

  let currentId = wpId;
  for (let depth = 0; depth < 10; depth++) {
    const wp = await tx.workPackage.findUnique({ where: { id: currentId }, select: { parentId: true } });
    if (!wp?.parentId) return;

    const parent = await tx.workPackage.findUnique({
      where: { id: wp.parentId },
      select: { id: true, code: true, projectId: true, progress: true, parentId: true, completedAt: true, status: { select: { code: true } } },
    });
    if (!parent) return;

    const siblings = await tx.workPackage.findMany({
      where: { parentId: parent.id, deletedAt: null },
      select: { progress: true, completedAt: true, status: { select: { code: true } } },
    });
    if (siblings.length === 0) return;

    const isDone = (s: { progress: number; status: { code: string } }) => s.status.code === "done" || s.progress >= 100;
    const done = siblings.filter(isDone).length;
    const ratio = Math.min(99, Math.round((done / siblings.length) * 100));

    if (done === siblings.length) {
      // 父级完成时间 = 最后一个子级的完成时间
      const latest = latestCompletedAt(siblings) ?? parent.completedAt ?? new Date();
      const statusChanged = parent.status.code !== "done";
      const timeChanged = !parent.completedAt || parent.completedAt.getTime() !== latest.getTime();
      if (!statusChanged && !timeChanged) return;
      await tx.workPackage.update({ where: { id: parent.id }, data: { statusId: doneStatusId, progress: 100, completedAt: latest } });
      if (statusChanged) {
        await tx.activity.create({
          data: {
            projectId: parent.projectId, actorId, action: "wp.auto_complete", targetType: "work_package", targetId: parent.id,
            summary: `${parent.code} 的子工作包全部完成，自动置为已完成`,
          },
        });
      }
    } else if (done < siblings.length && parent.status.code === "done") {
      await tx.workPackage.update({
        where: { id: parent.id },
        data: { statusId: inProgressStatusId, progress: ratio, completedAt: null },
      });
      await tx.activity.create({
        data: {
          projectId: parent.projectId, actorId, action: "wp.auto_reopen", targetType: "work_package", targetId: parent.id,
          summary: `${parent.code} 有未完成的子工作包，自动重新打开（进度 ${ratio}%）`,
        },
      });
    } else {
      // 状态无需变化时停止向上
      return;
    }

    currentId = parent.id;
  }
}
