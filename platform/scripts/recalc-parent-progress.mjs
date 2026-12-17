/**
 * 重算所有父级工作包的进度与完成状态（幂等）。
 *
 * 背景：旧逻辑只在「子项全部完成 / 父级重新打开」时才写父级进度，
 * 子项部分完成时父级会一直停在旧值（常见为 0%）。新规则是：
 *   父级进度 = 未删除子项进度的平均值（四舍五入；未全部完成时最高 99）
 * 本脚本用于升级后修复历史数据，migrate 服务每次启动都会跑一遍。
 *
 * 用法：node scripts/recalc-parent-progress.mjs
 */
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const statuses = await prisma.wpStatus.findMany({
  where: { code: { in: ["done", "in_progress"] } },
  select: { code: true, id: true },
});
const doneId = statuses.find((s) => s.code === "done")?.id;
const inProgressId = statuses.find((s) => s.code === "in_progress")?.id;
if (!doneId || !inProgressId) {
  console.error("[recalc-parent-progress] 缺少「已完成 / 进行中」状态字典，跳过");
  await prisma.$disconnect();
  process.exit(0);
}

const parents = await prisma.workPackage.findMany({
  where: { deletedAt: null, children: { some: { deletedAt: null } } },
  select: {
    id: true, code: true, progress: true, completedAt: true, statusId: true,
    status: { select: { code: true } },
    children: {
      where: { deletedAt: null },
      select: { progress: true, completedAt: true, status: { select: { code: true } } },
    },
  },
});

const eff = (c) => (c.status.code === "done" || c.progress >= 100 ? 100 : Math.max(0, Math.min(99, c.progress)));

let changed = 0;
for (const parent of parents) {
  const children = parent.children;
  const allDone = children.every((c) => eff(c) === 100);
  const average = Math.round(children.reduce((sum, c) => sum + eff(c), 0) / children.length);
  const progress = allDone ? 100 : Math.min(99, average);

  let statusId = parent.statusId;
  if (allDone) statusId = doneId;
  else if (parent.status.code === "done") statusId = inProgressId;
  else if (parent.status.code === "not_started" && progress > 0) statusId = inProgressId;

  let latest = null;
  if (allDone) {
    for (const c of children) {
      if (c.completedAt && (!latest || c.completedAt > latest)) latest = c.completedAt;
    }
    latest = latest ?? parent.completedAt ?? new Date();
  }

  const statusChanged = statusId !== parent.statusId;
  const progressChanged = progress !== parent.progress;
  const timeChanged = allDone
    ? !parent.completedAt || parent.completedAt.getTime() !== latest.getTime()
    : parent.completedAt !== null;
  if (!statusChanged && !progressChanged && !timeChanged) continue;

  await prisma.workPackage.update({ where: { id: parent.id }, data: { progress, statusId, completedAt: latest } });
  changed++;
  console.log(`[recalc-parent-progress] ${parent.code}: ${parent.progress}% → ${progress}%${statusChanged ? " · 状态同步" : ""}`);
}

console.log(`[recalc-parent-progress] 检查 ${parents.length} 个父级，修正 ${changed} 个`);
await prisma.$disconnect();
