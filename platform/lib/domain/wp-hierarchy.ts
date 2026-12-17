import type { Prisma } from "@prisma/client";
import { latestCompletedAt } from "./wp-completion";

type Tx = Prisma.TransactionClient;

type ChildStat = { progress: number; completedAt: Date | null; status: { code: string } };

/** 子项的有效完成度：状态已完成或进度 100 视为 100；未完成的不超过 99 */
function effectiveProgress(c: ChildStat): number {
  if (c.status.code === "done" || c.progress >= 100) return 100;
  return Math.max(0, Math.min(99, c.progress));
}

/**
 * 重新计算「某一个父级」（只看未删除的子项）：
 *  - 进度 = 子项有效进度的平均值（四舍五入；未全部完成时最高 99）
 *  - 子项全部完成 → 父级置为已完成（完成时间取最后一个子项）
 *  - 父级已完成但子项未全部完成 → 重新打开
 *  - 父级未开始但子项已有进度 → 置为进行中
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

  const allDone = siblings.every((s) => effectiveProgress(s) === 100);
  const average = Math.round(siblings.reduce((sum, s) => sum + effectiveProgress(s), 0) / siblings.length);
  const progress = allDone ? 100 : Math.min(99, average);

  let nextStatus = parent.status.code;
  if (allDone) nextStatus = "done";
  else if (parent.status.code === "done") nextStatus = "in_progress";
  else if (parent.status.code === "not_started" && progress > 0) nextStatus = "in_progress";

  // 完成时间取最后一个子项；未全部完成则清空
  const latest = allDone ? (latestCompletedAt(siblings) ?? parent.completedAt ?? new Date()) : null;

  const statusChanged = nextStatus !== parent.status.code;
  const progressChanged = parent.progress !== progress;
  const timeChanged = allDone
    ? !parent.completedAt || parent.completedAt.getTime() !== latest!.getTime()
    : parent.completedAt !== null;
  if (!statusChanged && !progressChanged && !timeChanged) return false;

  await tx.workPackage.update({
    where: { id: parent.id },
    data: {
      progress,
      completedAt: latest,
      ...(statusChanged ? { statusId: nextStatus === "done" ? doneStatusId : inProgressStatusId } : {}),
    },
  });

  if (statusChanged) {
    const prev = parent.status.code;
    await tx.activity.create({
      data: {
        projectId: parent.projectId, actorId,
        action: nextStatus === "done" ? "wp.auto_complete" : prev === "done" ? "wp.auto_reopen" : "wp.auto_start",
        targetType: "work_package", targetId: parent.id,
        summary:
          nextStatus === "done"
            ? `${parent.code} 的子工作包全部完成，自动置为已完成`
            : prev === "done"
              ? `${parent.code} 有未完成的子工作包，自动重新打开（进度 ${progress}%）`
              : `${parent.code} 的子工作包已有进度，自动置为进行中（进度 ${progress}%）`,
      },
    });
  }
  return true;
}

/**
 * 从指定节点开始，重算它自身（若它有子项）并沿祖先链向上同步。
 * 用于改父级后重算「新父级」与「旧父级」两条链，也用于让父级自身的进度跟随子项。
 */
export async function syncParentChain(tx: Tx, id: number | null | undefined, actorId: number): Promise<void> {
  if (!id) return;

  const statusRows = await tx.wpStatus.findMany({ where: { code: { in: ["done", "in_progress"] } }, select: { code: true, id: true } });
  const doneStatusId = statusRows.find((s) => s.code === "done")?.id;
  const inProgressStatusId = statusRows.find((s) => s.code === "in_progress")?.id;
  if (!doneStatusId || !inProgressStatusId) return;

  let currentId: number | null = id;
  for (let depth = 0; depth < 10 && currentId; depth++) {
    const changed = await syncOneParent(tx, currentId, actorId, doneStatusId, inProgressStatusId);
    if (!changed) return;
    const p: { parentId: number | null } | null = await tx.workPackage.findUnique({ where: { id: currentId }, select: { parentId: true } });
    currentId = p?.parentId ?? null;
  }
}

/**
 * 父子状态双向同步（从某个工作包的父级开始往上）：
 * - 子级全部完成 → 逐级把父级置为已完成；
 * - 父级已完成但出现未完成子级（新增/重开）→ 逐级重新打开并回算进度；
 * - 父级进度始终按未删除子项的平均进度回算。
 */
export async function syncAncestors(tx: Tx, wpId: number, actorId: number): Promise<void> {
  const wp = await tx.workPackage.findUnique({ where: { id: wpId }, select: { parentId: true } });
  await syncParentChain(tx, wp?.parentId ?? null, actorId);
}
