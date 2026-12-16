"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { projectEditSchema } from "@/lib/domain/project-edit";
import { applyProjectTemplate } from "@/lib/domain/project-template";
import { revalidatePath } from "next/cache";

export type EditProjectState = { error?: string };

export async function saveProject(_prev: EditProjectState, formData: FormData): Promise<EditProjectState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const projectId = Number(formData.get("projectId"));
  if (!projectId) return { error: "缺少项目" };

  const membership = await projectRole(user.id, projectId);
  if (!user.isAdmin && (!membership || !can(membership.role, "project.editInfo", { isAdmin: user.isAdmin }))) {
    return { error: "当前角色不能修改项目信息" };
  }

  const parsed = projectEditSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const manager = await prisma.user.findUnique({ where: { id: d.managerId, disabledAt: null }, select: { id: true } });
  if (!manager) return { error: "负责人不存在或已停用" };

  const date = (s: string) => (s ? new Date(`${s}T00:00:00+08:00`) : null);

  await prisma.$transaction([
    prisma.project.update({
      where: { id: projectId },
      data: {
        name: d.name,
        client: d.client,
        status: d.status,
        health: d.health,
        visibility: d.visibility,
        managerId: d.managerId,
        startDate: date(d.startDate)!,
        dueDate: date(d.dueDate)!,
        warrantyStart: date(d.warrantyStart ?? ""),
        warrantyEnd: date(d.warrantyEnd ?? ""),
        warrantySla: d.warrantySla || null,
      },
    }),
    prisma.auditLog.create({
      data: { actorId: user.id, action: "update_project", targetType: "project", targetId: projectId, detail: d.name },
    }),
    prisma.activity.create({
      data: { projectId, actorId: user.id, action: "project.update", targetType: "project", targetId: projectId, summary: `更新项目信息：${d.name}` },
    }),
  ]);

  redirect("/overview?saved=1");
}

/** 按项目当前模板补齐缺失的阶段工作包 */
export async function addMissingPhases(_prev: EditProjectState, formData: FormData): Promise<EditProjectState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  const projectId = Number(formData.get("projectId"));
  if (!projectId) return { error: "缺少项目" };

  const membership = await projectRole(user.id, projectId);
  if (!user.isAdmin && (!membership || !can(membership.role, "project.editInfo", { isAdmin: user.isAdmin }))) {
    return { error: "当前角色不能修改项目信息" };
  }

  const project = await prisma.project.findUnique({ where: { id: projectId }, select: { templateCode: true, startDate: true, dueDate: true } });
  if (!project) return { error: "项目不存在" };

  const created = await prisma.$transaction((tx) =>
    applyProjectTemplate(tx, {
      projectId,
      start: project.startDate,
      due: project.dueDate,
      actorId: user.id,
      onlyMissing: true,
    }),
  );

  revalidatePath("/overview/edit");
  revalidatePath("/work-packages");
  return created > 0 ? {} : { error: "没有需要补齐的阶段" };
}
