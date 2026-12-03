"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { currentProject } from "@/lib/data/work-packages";
import { deliverableCreateSchema } from "@/lib/domain/ledgers";

export type DeliverableCreateState = { error?: string };

export async function createDeliverable(_prev: DeliverableCreateState, formData: FormData): Promise<DeliverableCreateState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  const project = await currentProject();
  if (!project) return { error: "请先选择项目" };

  const m = await projectRole(user.id, project.id);
  if (!m || !can(m.role, "project.editInfo", { isAdmin: user.isAdmin })) {
    return { error: "只有项目经理可以新增交付物" };
  }

  const parsed = deliverableCreateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const [wp, owner] = await Promise.all([
    prisma.workPackage.findFirst({ where: { id: d.workPackageId, projectId: project.id, deletedAt: null }, select: { id: true } }),
    prisma.projectMember.findFirst({ where: { id: d.ownerId, projectId: project.id }, select: { id: true } }),
  ]);
  if (!wp) return { error: "关联工作包不存在" };
  if (!owner) return { error: "负责人不在该项目成员中" };

  await prisma.$transaction([
    prisma.deliverable.create({
      data: {
        projectId: project.id,
        workPackageId: wp.id,
        title: d.title,
        kind: d.kind,
        plannedDate: new Date(`${d.plannedDate}T00:00:00+08:00`),
        ownerId: owner.id,
      },
    }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "create_deliverable", targetType: "deliverable", detail: d.title } }),
    prisma.activity.create({ data: { projectId: project.id, actorId: user.id, action: "deliverable.create", targetType: "deliverable", summary: `新增交付物：${d.title}` } }),
  ]);

  redirect("/deliverables?created=1");
}
