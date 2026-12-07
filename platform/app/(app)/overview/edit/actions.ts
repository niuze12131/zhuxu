"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { projectEditSchema } from "@/lib/domain/project-edit";

export type EditProjectState = { error?: string };

export async function saveProject(_prev: EditProjectState, formData: FormData): Promise<EditProjectState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const projectId = Number(formData.get("projectId"));
  if (!projectId) return { error: "缺少项目" };

  const membership = await projectRole(user.id, projectId);
  if (!user.isAdmin && (!membership || !can(membership.role, "project.editInfo", { isAdmin: user.isAdmin }))) {
    return { error: "只有项目经理可以修改项目信息" };
  }

  const parsed = projectEditSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const date = (s: string) => (s ? new Date(`${s}T00:00:00+08:00`) : null);

  await prisma.$transaction([
    prisma.project.update({
      where: { id: projectId },
      data: {
        name: d.name,
        client: d.client,
        status: d.status,
        health: d.health,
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
