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
  return { user, role: m.role };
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

  // 不可恢复的级联删除：只有项目经理（该项目的 pm 角色）能做，成员不行
  if (!can(g.role, "project.purge", { isAdmin: g.user.isAdmin })) {
    await setFlash("error", "只有项目经理可以彻底删除项目");
    return;
  }

  const p = await prisma.project.findUnique({ where: { id: projectId }, select: { name: true, code: true, archivedAt: true } });
  if (!p) { await setFlash("error", "项目不存在"); return; }
  if (!p.archivedAt) { await setFlash("error", "请先归档再彻底删除"); return; }

  // 不可恢复的级联删除，必须与审计同事务：要么都成功，要么都不落
  await prisma.$transaction([
    prisma.auditLog.create({
      data: {
        actorId: g.user.id,
        action: "purge_project",
        targetType: "project",
        targetId: projectId,
        detail: `${p.code} ${p.name}（彻底删除，级联清除工作包/文档/台账等）`,
      },
    }),
    prisma.project.delete({ where: { id: projectId } }),
  ]);
  await setFlash("ok", `已彻底删除「${p.name}」`);
  revalidatePath("/portfolio");
  revalidatePath("/", "layout");
}

/**
 * 快捷切换项目可见性（项目总览行 ⋯ 菜单）。
 * 与「编辑项目信息」共用同一个字段与同一份权限（project.editInfo）。
 */
export async function setProjectVisibility(formData: FormData): Promise<void> {
  const projectId = Number(formData.get("projectId"));
  const visibility = String(formData.get("visibility") ?? "");
  if (!Number.isFinite(projectId)) return;
  if (visibility !== "members" && visibility !== "org") { await setFlash("error", "可见性取值不合法"); return; }

  // 与 overview/edit 的 saveProject 保持一致：平台管理员可改任意项目，其他人需该项目 + editInfo
  const user = await getSessionUser();
  if (!user) { await setFlash("error", "登录已过期"); return; }
  const m = await projectRole(user.id, projectId);
  if (!user.isAdmin && (!m || !can(m.role, "project.editInfo", { isAdmin: user.isAdmin }))) {
    await setFlash("error", "当前角色不能修改项目可见性");
    return;
  }

  await prisma.$transaction([
    prisma.project.update({ where: { id: projectId }, data: { visibility } }),
    prisma.auditLog.create({
      data: { actorId: user.id, action: "update_visibility", targetType: "project", targetId: projectId, detail: visibility === "org" ? "改为组织内公开" : "改为仅成员可见" },
    }),
  ]);
  await setFlash("ok", visibility === "org" ? "已设为组织内公开（非成员只读）" : "已改为仅成员可见");
  revalidatePath("/portfolio");
  revalidatePath("/", "layout");
}
