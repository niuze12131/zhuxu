import { prisma } from "@/lib/db";

/**
 * 跨项目视图的可见范围（docs/04 §3.1）：
 * - 平台管理员：可见全部未归档项目
 * - 其他用户：自己作为成员加入的项目 ∪ 组织内公开（visibility = "org"）的未归档项目
 *
 * 注意：这里只决定「能读到什么」。所有写操作仍然各自用 projectRole() 校验成员身份，
 * 组织内公开的项目对非成员一律只读。
 */
export async function scopedProjectIds(userId: number, isAdmin: boolean): Promise<number[]> {
  if (isAdmin) {
    const all = await prisma.project.findMany({ where: { archivedAt: null }, select: { id: true } });
    return all.map((p) => p.id);
  }
  const [mine, open] = await Promise.all([
    prisma.projectMember.findMany({ where: { userId }, select: { projectId: true } }),
    prisma.project.findMany({ where: { visibility: "org", archivedAt: null }, select: { id: true } }),
  ]);
  return [...new Set([...mine.map((m) => m.projectId), ...open.map((p) => p.id)])];
}

/** 该项目是否对「非成员」开放只读（用于页面提示） */
export async function isOrgVisible(projectId: number): Promise<boolean> {
  const p = await prisma.project.findUnique({ where: { id: projectId }, select: { visibility: true } });
  return p?.visibility === "org";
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
