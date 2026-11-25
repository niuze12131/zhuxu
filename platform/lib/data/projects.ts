import { cookies } from "next/headers";
import { prisma } from "@/lib/db";

export const PROJECT_COOKIE = "zx_project";

export async function listProjects() {
  return prisma.project.findMany({
    where: { archivedAt: null },
    orderBy: { id: "asc" },
    select: { id: true, name: true, code: true },
  });
}

/** 当前项目：优先取 cookie 选中的，失效则回落到第一个未归档项目 */
export async function resolveCurrentProject() {
  const jar = await cookies();
  const raw = jar.get(PROJECT_COOKIE)?.value;
  const id = raw ? Number(raw) : NaN;

  if (Number.isFinite(id)) {
    const picked = await prisma.project.findFirst({
      where: { id, archivedAt: null },
      select: { id: true, name: true, code: true, health: true },
    });
    if (picked) return picked;
  }

  return prisma.project.findFirst({
    where: { archivedAt: null },
    orderBy: { id: "asc" },
    select: { id: true, name: true, code: true, health: true },
  });
}
