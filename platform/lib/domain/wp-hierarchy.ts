import type { Prisma } from "@prisma/client";
import { latestCompletedAt } from "./wp-completion";

type Tx = Prisma.TransactionClient;

/**
 * 重新计算「某一个父级」的状态（只看未删除的子项）。
 * 返回 true 表示父级被改动，调用方应继续往上同步。
 */
async function syncOneParent(
  tx: Tx,
  parentId: number,
  actorId: number,
  doneStatusId: number,
  inProgressStatusId: number
): Promise<boolean> {
  const parent = await tx.workPackage.findUnique({
    where: { id: parentId },
    select: { id: true, code: true, projectId: true, progress: true, parentId: true, completedAt: true, status: { select: { code: true } } },
  });
  if (!parent) return false;

  const siblings = await tx.workPackage.findMany({
    where: { parentId: parent.id, deletedAt: null },
    select: { progress: true, completedAt: true, status: { select: { code: true } } },
  });
  if (siblings.length === 0) return false;

  const isDone = (s: { progress: number; status: { code: string } }) => s.status.code === "done" || s.progress >= 100;
  const done = siblings.filter(isDone).length;
  const ratio = Math.min(99, Math.round((done / siblings.length) * 100));

  if (done === siblings.length) {
    // 父级完成时间 = 最后一个子级的完成时间
    const latest = latestCompletedAt(siblings) ?? parent.completedAt ?? new Date();
    const statusChanged = parent.status.code !== "done";
    const timeChanged = !parent.completedAt || parent.completedAt.getTime() !== latest.getTime();
    if (!statusChanged && !timeChanged) return false;

    await tx.workPackage.update({ where: { id: parent.id }, data: { statusId: doneStatusId, progress: 100, completedAt: latest } });
    if (statusChanged) {
      await tx.activity.create({
        data: {
          projectId: parent.projectId, actorId, action: "wp.auto_complete", targetType: "work_package", targetId: parent.id,
          summary: `${parent.code} 的子工作包全部完成，自动置为已完成`,
        },
      });
    }
    return true;
  }

  if (parent.status.code === "done") {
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
    return true;
  }

  return false;
}

/**
 * 从指定父级开始，沿祖先链向上同步（用于改父级后重算「新父级」与「旧父级」两条链）。
 */
export async function syncParentChain(tx: Tx, parentId: number | null | undefined, actorId: number): Promise<void> {
  if (!parentId) return;

  const statusRows = await tx.wpStatus.findMany({ where: { code: { in: ["done", "in_progress"] } }, select: { code: true, id: true } });
  const doneStatusId = statusRows.find((s) => s.code === "done")?.id;
  const inProgressStatusId = statusRows.find((s) => s.code === "in_progress")?.id;
  if (!doneStatusId || !inProgressStatusId) return;

  let currentId: number | null = parentId;
  for (let depth = 0; depth < 10 && currentId; depth++) {
    const changed = await syncOneParent(tx, currentId, actorId, doneStatusId, inProgressStatusId);
    if (!changed) return;
    const p: { parentId: number | null } | null = await tx.workPackage.findUnique({ where: { id: currentId }, select: { parentId: true } });
    currentId = p?.parentId ?? null;
  }
}

/**
 * 父子状态双向同步：
 * - 子级全部完成 → 逐级把父级置为已完成；
 * - 父级已完成但出现未完成子级（新增/重开）→ 逐级重新打开，进度按完成比例回算。
 */
export async function syncAncestors(tx: Tx, wpId: number, actorId: number): Promise<void> {
  const wp = await tx.workPackage.findUnique({ where: { id: wpId }, select: { parentId: true } });
  await syncParentChain(tx, wp?.parentId ?? null, actorId);
}
