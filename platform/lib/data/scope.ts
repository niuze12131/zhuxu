import { prisma } from "@/lib/db";

/**
 * 跨项目视图的可见范围：
 * - 平台管理员：可见全部未归档项目
 * - 其他用户：仅自己作为成员加入的项目
 */
export async function scopedProjectIds(userId: number, isAdmin: boolean): Promise<number[]> {
  if (isAdmin) {
    const all = await prisma.project.findMany({ where: { archivedAt: null }, select: { id: true } });
    return all.map((p) => p.id);
  }
  const mine = await prisma.projectMember.findMany({ where: { userId }, select: { projectId: true } });
  return mine.map((m) => m.projectId);
}

/** 当前用户在可见项目里的成员记录 id（用于「指派给我」类统计） */
export async function scopedMemberIds(userId: number, projectIds: number[]): Promise<number[]> {
  if (projectIds.length === 0) return [];
  const rows = await prisma.projectMember.findMany({
    where: { userId, projectId: { in: projectIds } },
    select: { id: true },
  });
  return rows.map((r) => r.id);
}
