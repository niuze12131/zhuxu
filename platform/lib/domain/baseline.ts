import { prisma } from "@/lib/db";

/**
 * 设定 / 重建计划基线。
 *
 * 规则（docs/04 §3.7）：
 *  - 版本号单调递增，旧版本保留为历史，不提供删除某一版
 *  - 新版本成为唯一 isCurrent，甘特基线取它
 *  - 必须填理由（理由的长度校验在上层 action 里做）
 *  - 只快照「已排期」的工作包；未排期的条目没有可承诺的日期
 */
export async function createBaseline(projectId: number, reason: string, createdById: number) {
  const wps = await prisma.workPackage.findMany({
    where: {
      projectId,
      deletedAt: null,
      code: { startsWith: "WP-" },
      startDate: { not: null },
      dueDate: { not: null },
    },
    select: { id: true, startDate: true, dueDate: true },
  });
  if (wps.length === 0) return { error: "还没有已排期的工作包，无法设基线" as const };

  const result = await prisma.$transaction(async (tx) => {
    const last = await tx.projectBaseline.findFirst({
      where: { projectId },
      orderBy: { version: "desc" },
      select: { version: true },
    });
    const version = (last?.version ?? 0) + 1;

    await tx.projectBaseline.updateMany({ where: { projectId, isCurrent: true }, data: { isCurrent: false } });
    const created = await tx.projectBaseline.create({
      data: { projectId, version, reason, createdById, isCurrent: true },
    });
    await tx.baselineItem.createMany({
      data: wps.map((w) => ({
        baselineId: created.id,
        wpId: w.id,
        startDate: w.startDate as Date,
        dueDate: w.dueDate as Date,
      })),
    });
    await tx.project.update({
      where: { id: projectId },
      data: { baselineVersion: version, baselineCreatedAt: new Date(), baselineReason: reason },
    });
    await tx.auditLog.create({
      data: {
        actorId: createdById,
        action: "create_baseline",
        targetType: "project",
        targetId: projectId,
        detail: `基线 v${version}：${reason}（${wps.length} 条）`,
      },
    });
    await tx.activity.create({
      data: {
        projectId,
        actorId: createdById,
        action: "baseline.create",
        targetType: "project",
        targetId: projectId,
        summary: `设定基线 v${version}`,
      },
    });
    return { version, items: wps.length };
  });

  return result;
}
