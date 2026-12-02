"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { projectCreateSchema } from "@/lib/domain/project-create";
import { nextProjectCode } from "@/lib/domain/project-code";
import { PROJECT_COOKIE } from "@/lib/data/projects";

export type CreateState = { error?: string };

/** 建项目权限：平台管理员，或任一项目的项目经理（复用 project.editInfo） */
export async function canCreateProject(userId: number, isAdmin: boolean) {
  if (isAdmin) return true;
  const memberships = await prisma.projectMember.findMany({ where: { userId }, select: { role: { select: { code: true } } } });
  return memberships.some((m) => can(m.role.code as "pm" | "member" | "viewer", "project.editInfo"));
}

export async function createProject(_prev: CreateState, formData: FormData): Promise<CreateState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期，请重新登录" };
  if (!(await canCreateProject(user.id, user.isAdmin))) return { error: "只有项目经理或平台管理员可以新建项目" };

  const parsed = projectCreateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const manager = await prisma.user.findUnique({ where: { id: d.managerId }, select: { id: true } });
  if (!manager) return { error: "负责人不存在" };

  const pmRole = await prisma.role.findUnique({ where: { code: "pm" }, select: { id: true } });
  if (!pmRole) return { error: "缺少项目经理角色，请先初始化字典" };

  const start = new Date(`${d.startDate}T00:00:00+08:00`);
  const due = new Date(`${d.dueDate}T00:00:00+08:00`);
  const warrantyEnd = d.warrantyEnd ? new Date(`${d.warrantyEnd}T00:00:00+08:00`) : null;

  let created: { id: number; code: string } | null = null;

  // 编号由服务端生成（PRJ-年度-序号），并发下靠唯一约束兜底重试
  for (let attempt = 0; attempt < 5 && !created; attempt++) {
    try {
      created = await prisma.$transaction(async (tx) => {
        const code = await nextProjectCode(tx, start.getFullYear());
        const project = await tx.project.create({
          data: {
            code,
            name: d.name,
            client: d.client,
            status: d.status,
            health: d.health,
            startDate: start,
            dueDate: due,
            managerId: manager.id,
            warrantyStart: warrantyEnd ? due : null,
            warrantyEnd,
          },
          select: { id: true, code: true },
        });

        // 负责人与创建人都进项目成员（PM），保证建完即可见
        const memberIds = [...new Set([manager.id, user.id])];
        for (const userId of memberIds) {
          await tx.projectMember.create({
            data: {
              projectId: project.id,
              userId,
              roleId: pmRole.id,
              jobTitle: userId === manager.id ? "项目经理" : "项目创建人",
            },
          });
        }

        await tx.auditLog.create({
          data: { actorId: user.id, action: "create_project", targetType: "project", targetId: project.id, detail: `${project.code} ${d.name}` },
        });
        await tx.activity.create({
          data: { projectId: project.id, actorId: user.id, action: "project.create", targetType: "project", targetId: project.id, summary: `创建项目：${d.name}` },
        });

        return project;
      });
    } catch (err) {
      const isUnique = err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
      if (!isUnique) throw err;
      // 编号被并发占用，重算一次
    }
  }

  if (!created) return { error: "项目编号分配失败，请重试" };

  const jar = await cookies();
  jar.set(PROJECT_COOKIE, String(created.id), { path: "/", maxAge: 60 * 60 * 24 * 90, sameSite: "lax" });

  redirect(`/overview?created=${created.id}`);
}
