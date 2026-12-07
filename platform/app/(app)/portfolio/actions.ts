"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { setFlash } from "@/lib/flash";

async function guard(projectId: number) {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" as const };
  const m = await projectRole(user.id, projectId);
  if (!m) return { error: "无权访问该项目" as const };
  if (!can(m.role, "project.archive", { isAdmin: user.isAdmin })) return { error: "当前角色不能归档项目" as const };
  return { user };
}

/** 归档项目（软删除，可在「已归档」里恢复） */
export async function archiveProject(formData: FormData): Promise<void> {
  const projectId = Number(formData.get("projectId"));
  if (!projectId) return;

  const g = await guard(projectId);
  if ("error" in g) { await setFlash("error", g.error ?? "操作未生效"); return; }

  const p = await prisma.project.findUnique({ where: { id: projectId }, select: { name: true, code: true, archivedAt: true } });
  if (!p) { await setFlash("error", "项目不存在"); return; }
  if (p.archivedAt) { await setFlash("error", "项目已在归档中"); return; }

  await prisma.$transaction([
    prisma.project.update({ where: { id: projectId }, data: { archivedAt: new Date() } }),
    prisma.auditLog.create({ data: { actorId: g.user.id, action: "archive_project", targetType: "project", targetId: projectId, detail: `${p.code} ${p.name}` } }),
  ]);

  await setFlash("ok", `已归档「${p.name}」，可在「已归档」中恢复`);
  revalidatePath("/portfolio");
  revalidatePath("/", "layout");
}

/** 恢复归档项目 */
export async function restoreProject(formData: FormData): Promise<void> {
  const projectId = Number(formData.get("projectId"));
  if (!projectId) return;

  const g = await guard(projectId);
  if ("error" in g) { await setFlash("error", g.error ?? "操作未生效"); return; }

  const p = await prisma.project.findUnique({ where: { id: projectId }, select: { name: true } });
  if (!p) { await setFlash("error", "项目不存在"); return; }

  await prisma.$transaction([
    prisma.project.update({ where: { id: projectId }, data: { archivedAt: null } }),
    prisma.auditLog.create({ data: { actorId: g.user.id, action: "restore_project", targetType: "project", targetId: projectId, detail: p.name } }),
  ]);

  await setFlash("ok", `已恢复「${p.name}」`);
  revalidatePath("/portfolio");
  revalidatePath("/", "layout");
}

/** 彻底删除已归档项目（级联删除其数据，不可恢复） */
export async function purgeProject(formData: FormData): Promise<void> {
  const projectId = Number(formData.get("projectId"));
  if (!projectId) return;

  const g = await guard(projectId);
  if ("error" in g) { await setFlash("error", g.error ?? "操作未生效"); return; }

  const p = await prisma.project.findUnique({ where: { id: projectId }, select: { name: true, archivedAt: true } });
  if (!p) { await setFlash("error", "项目不存在"); return; }
  if (!p.archivedAt) { await setFlash("error", "请先归档再彻底删除"); return; }

  await prisma.project.delete({ where: { id: projectId } });
  await setFlash("ok", `已彻底删除「${p.name}」`);
  revalidatePath("/portfolio");
  revalidatePath("/", "layout");
}
