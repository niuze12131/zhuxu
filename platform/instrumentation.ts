/**
 * 服务启动时做一次轻量数据修复（幂等）：
 * 已完成父级的 completedAt 校正为最后一个子级的完成时间。
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  try {
    const { prisma } = await import("./lib/db");
    const parents = await prisma.workPackage.findMany({
      where: { deletedAt: null, status: { code: "done" }, children: { some: { deletedAt: null } } },
      select: {
        id: true,
        completedAt: true,
        children: { where: { deletedAt: null }, select: { completedAt: true, status: { select: { code: true } } } },
      },
    });
    for (const parent of parents) {
      const allDone = parent.children.every((c) => c.status.code === "done");
      if (!allDone) continue;
      const latest = parent.children.reduce<Date | null>((acc, c) => {
        if (!c.completedAt) return acc;
        return !acc || c.completedAt.getTime() > acc.getTime() ? c.completedAt : acc;
      }, null);
      if (!latest) continue;
      if (!parent.completedAt || parent.completedAt.getTime() !== latest.getTime()) {
        await prisma.workPackage.update({ where: { id: parent.id }, data: { completedAt: latest } });
      }
    }
  } catch (e) {
    console.error("启动数据修复失败（不影响服务）：", e);
  }
}
