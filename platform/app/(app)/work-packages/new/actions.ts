"use server";

import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { formatWpCode, maxWpSeq, wpCreateSchema } from "@/lib/domain/work-package";
import { syncAncestors } from "@/lib/domain/wp-hierarchy";
import { currentProject } from "@/lib/data/work-packages";
import { notifyWorkPackage } from "@/lib/notify/work-packages";

export type CreateWpState = { error?: string };

export async function createWorkPackage(_prev: CreateWpState, formData: FormData): Promise<CreateWpState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期，请重新登录" };

  const project = await currentProject();
  if (!project) return { error: "请先选择项目" };

  const membership = await projectRole(user.id, project.id);
  if (!membership || !can(membership.role, "wp.create", { isAdmin: user.isAdmin })) {
    return { error: "当前角色不能新建工作包" };
  }

  const parsed = wpCreateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const [type, status, priority] = await Promise.all([
    prisma.wpType.findUnique({ where: { code: d.typeCode }, select: { id: true } }),
    prisma.wpStatus.findUnique({ where: { code: d.statusCode }, select: { id: true } }),
    d.priorityCode ? prisma.priority.findUnique({ where: { code: d.priorityCode }, select: { id: true } }) : Promise.resolve(null),
  ]);
  if (!type || !status) return { error: "类型或状态不存在，请先在平台设置里维护字典" };

  const assigneeId = d.assigneeId && Number(d.assigneeId) > 0 ? Number(d.assigneeId) : null;
  if (assigneeId) {
    const member = await prisma.projectMember.findFirst({ where: { id: assigneeId, projectId: project.id }, select: { id: true } });
    if (!member) return { error: "负责人不在该项目成员中" };
  }

  let parentId: number | null = null;
  if (d.parentId > 0) {
    const parent = await prisma.workPackage.findFirst({
      where: { id: d.parentId, projectId: project.id, deletedAt: null },
      select: { id: true },
    });
    if (!parent) return { error: "父工作包不存在或不属于当前项目" };
    parentId = parent.id;
  }

  const start = new Date(`${d.startDate}T00:00:00+08:00`);
  const due = new Date(`${d.dueDate}T00:00:00+08:00`);
  const estimatedHours = d.estimatedHours === "" || d.estimatedHours === undefined ? null : Number(d.estimatedHours);

  let created: { id: number; code: string } | null = null;

  for (let attempt = 0; attempt < 5 && !created; attempt++) {
    try {
      created = await prisma.$transaction(async (tx) => {
        const codes = (await tx.workPackage.findMany({ where: { code: { startsWith: "WP-" } }, select: { code: true } })).map((r) => r.code);
        const nextSeq = (maxWpSeq(codes) || 100) + 1;

        const wp = await tx.workPackage.create({
          data: {
            projectId: project.id,
            code: formatWpCode(nextSeq),
            subject: d.subject,
            typeId: type.id,
            statusId: status.id,
            priorityId: d.typeCode === "milestone" ? null : (priority?.id ?? null),
            assigneeId,
            startDate: start,
            dueDate: due,
            progress: d.statusCode === "done" ? 100 : 0,
            completedAt: d.statusCode === "done" ? new Date() : null,
            estimatedHours,
            parentId,
          },
          select: { id: true, code: true },
        });

        if (d.note) {
          await tx.comment.create({ data: { wpId: wp.id, authorId: user.id, body: d.note } });
        }
        // 在已完成阶段下新增子任务时，父级自动重新打开
        await syncAncestors(tx, wp.id, user.id);
        await tx.activity.create({ data: { projectId: project.id, actorId: user.id, action: "wp.create", targetType: "work_package", targetId: wp.id, summary: `新建工作包：${wp.code} ${d.subject}` } });
        await tx.auditLog.create({ data: { actorId: user.id, action: "create_work_package", targetType: "work_package", targetId: wp.id, detail: `${wp.code} ${d.subject}` } });
        return wp;
      });
    } catch (err) {
      const isUnique = err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
      if (!isUnique) throw err;
    }
  }

  if (!created) return { error: "编号分配失败，请重试" };

  // 指派通知：新负责人收到；创建人如果是负责人则自动排除
  await notifyWorkPackage({
    wpId: created.id,
    actorId: user.id,
    kind: "assign",
    title: `工作包指派：${created.code} ${d.subject}`,
    body: `项目：${project.name}\n创建人：${user.name}`,
  });

  redirect(`/work-packages/${created.id}?created=1`);
}
