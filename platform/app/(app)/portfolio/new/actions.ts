"use server";

import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { projectCreateSchema } from "@/lib/domain/project-create";
import { nextProjectCode } from "@/lib/domain/project-code";
import { projectRoleFor } from "@/lib/domain/roles";
import { PROJECT_COOKIE } from "@/lib/data/projects";
import { applyProjectTemplate, TEMPLATE_CODE, TEMPLATE_NONE } from "@/lib/domain/project-template";

export type CreateState = { error?: string };

/**
 * 建项目权限：任何已登录账号都可以建项目（产品要求）。
 * 建完创建人自动成为该项目项目经理，因此不会出现「建了却没权限管」的情况。
 */
export async function canCreateProject(userId: number) {
  return userId > 0;
}

export async function createProject(_prev: CreateState, formData: FormData): Promise<CreateState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期，请重新登录" };
  if (!(await canCreateProject(user.id))) return { error: "登录状态无效，请重新登录" };

  const parsed = projectCreateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const [manager, pmUser] = await Promise.all([
    prisma.user.findUnique({ where: { id: d.managerId }, select: { id: true, globalRole: true } }),
    prisma.user.findUnique({ where: { id: d.pmId }, select: { id: true, globalRole: true, disabledAt: true } }),
  ]);
  if (!manager) return { error: "负责人不存在" };
  if (!pmUser || pmUser.disabledAt) return { error: "指定的项目经理不可用" };
  if (pmUser.globalRole !== "pm") return { error: "指定的人不是全局项目经理，请先在平台设置里调整其角色" };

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
            templateCode: d.useTemplate === "1" ? TEMPLATE_CODE : TEMPLATE_NONE,
            warrantyStart: warrantyEnd ? due : null,
            warrantyEnd,
          },
          select: { id: true, code: true },
        });

        // 指定项目经理进项目（PM）；负责人按全局角色入项目
        const memberRole = await tx.role.findUnique({ where: { code: "member" }, select: { id: true } });
        await tx.projectMember.create({
          data: { projectId: project.id, userId: pmUser.id, roleId: pmRole.id, jobTitle: "项目经理" },
        });
        if (manager.id !== pmUser.id) {
          await tx.projectMember.create({
            data: {
              projectId: project.id,
              userId: manager.id,
              roleId: (await tx.role.findUnique({ where: { code: projectRoleFor(manager.globalRole) }, select: { id: true } }))?.id ?? memberRole?.id ?? pmRole.id,
              jobTitle: "项目负责人",
            },
          });
        }

        // 勾选模板才生成 12 个阶段；不勾选则空项目，之后可自行创建或到「编辑项目」补齐
        if (d.useTemplate === "1") {
          await applyProjectTemplate(tx, { projectId: project.id, start, due, actorId: user.id });
        }

        await tx.auditLog.create({
          data: { actorId: user.id, action: "create_project", targetType: "project", targetId: project.id, detail: `${project.code} ${d.name} · 模板 ${d.useTemplate === "1" ? TEMPLATE_CODE : TEMPLATE_NONE}` },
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

  redirect(`/portfolio?created=${created.id}`);
}
