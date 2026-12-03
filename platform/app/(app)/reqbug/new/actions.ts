"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { currentProject } from "@/lib/data/work-packages";
import { nextCode, reqbugCreateSchema } from "@/lib/domain/ledgers";

export type ReqbugCreateState = { error?: string };

export async function createReqbug(_prev: ReqbugCreateState, formData: FormData): Promise<ReqbugCreateState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  const project = await currentProject();
  if (!project) return { error: "请先选择项目" };

  const m = await projectRole(user.id, project.id);
  if (!m || !can(m.role, "reqbug.manage", { isAdmin: user.isAdmin })) return { error: "当前角色不能登记需求/缺陷" };

  const parsed = reqbugCreateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const owner = await prisma.projectMember.findFirst({ where: { id: d.ownerId, projectId: project.id }, select: { id: true } });
  if (!owner) return { error: "负责人不在该项目成员中" };

  const prefix = d.kind === "requirement" ? "REQ" : "BUG";
  const existing = (await prisma.reqBugRecord.findMany({ where: { projectId: project.id, kind: d.kind }, select: { code: true } })).map((r) => r.code);
  const code = nextCode(prefix, existing);

  await prisma.$transaction([
    prisma.reqBugRecord.create({
      data: {
        projectId: project.id,
        code,
        kind: d.kind,
        title: d.title,
        module: d.module,
        source: d.source,
        priority: d.kind === "requirement" ? (d.priority ?? "mid") : null,
        severity: d.kind === "bug" ? (d.severity ?? "mid") : null,
        ownerId: owner.id,
        expectAt: d.expectAt ? new Date(`${d.expectAt}T00:00:00+08:00`) : null,
        description: d.description || null,
      },
    }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "create_reqbug", targetType: "reqbug", detail: `${code} ${d.title}` } }),
    prisma.activity.create({ data: { projectId: project.id, actorId: user.id, action: "reqbug.create", targetType: "reqbug", summary: `登记${d.kind === "requirement" ? "需求" : "缺陷"}：${code} ${d.title}` } }),
  ]);

  redirect(`/reqbug?kind=${d.kind}&created=1`);
}
