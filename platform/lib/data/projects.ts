import { cookies } from "next/headers";
import { prisma } from "@/lib/db";
import { scopedProjectIds } from "@/lib/data/scope";
import { getSessionUser } from "@/lib/auth";

export const PROJECT_COOKIE = "zx_project";

/** 项目下拉：管理员看到全部，其他人只看到自己参与的项目 */
export async function listProjects() {
  const user = await getSessionUser();
  if (!user) return [];
  const ids = await scopedProjectIds(user.id, user.isAdmin);
  return prisma.project.findMany({
    where: { archivedAt: null, id: { in: ids } },
    orderBy: { id: "asc" },
    select: { id: true, name: true, code: true },
  });
}

/**
 * 当前项目：
 * 1) cookie 选中的项目（且必须是成员，管理员不受限）
 * 2) 回落到自己参与的第一个未归档项目
 * 3) 都没有则 null
 */
export async function resolveCurrentProject() {
  const user = await getSessionUser();
  if (!user) return null;

  const ids = await scopedProjectIds(user.id, user.isAdmin);
  if (ids.length === 0) return null;

  const jar = await cookies();
  const raw = jar.get(PROJECT_COOKIE)?.value;
  const picked = raw ? Number(raw) : NaN;

  if (Number.isFinite(picked) && ids.includes(picked)) {
    const project = await prisma.project.findFirst({
      where: { id: picked, archivedAt: null },
      select: { id: true, name: true, code: true, health: true, baselineVersion: true },
    });
    if (project) return project;
  }

  return prisma.project.findFirst({
    where: { id: { in: ids }, archivedAt: null },
    orderBy: { id: "asc" },
    select: { id: true, name: true, code: true, health: true, baselineVersion: true },
  });
}
