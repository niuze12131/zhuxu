"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { getSessionUser } from "@/lib/auth";
import { PROJECT_COOKIE } from "@/lib/data/projects";
import { prisma } from "@/lib/db";

export async function setCurrentProject(projectId: number): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const exists = await prisma.project.findFirst({ where: { id: projectId, archivedAt: null }, select: { id: true } });
  if (!exists) return;

  const jar = await cookies();
  jar.set(PROJECT_COOKIE, String(projectId), { path: "/", maxAge: 60 * 60 * 24 * 90, sameSite: "lax" });
  revalidatePath("/", "layout");
}
