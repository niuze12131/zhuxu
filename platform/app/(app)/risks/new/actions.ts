"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { currentProject } from "@/lib/data/work-packages";
import { nextCode, riskCreateSchema } from "@/lib/domain/ledgers";

export type RiskCreateState = { error?: string };

export async function createRisk(_prev: RiskCreateState, formData: FormData): Promise<RiskCreateState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  const project = await currentProject();
  if (!project) return { error: "请先选择项目" };

  const m = await projectRole(user.id, project.id);
  if (!m || !can(m.role, "risk.manage", { isAdmin: user.isAdmin })) return { error: "当前角色不能登记风险" };

  const parsed = riskCreateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const type = await prisma.wpType.findUnique({ where: { code: "task" }, select: { id: true } });
  const status = await prisma.wpStatus.findUnique({ where: { code: "not_started" }, select: { id: true } });
  if (!type || !status) return { error: "字典缺失，请先在平台设置维护工作包类型/状态" };

  const existing = (await prisma.workPackage.findMany({ where: { code: { startsWith: "R-" } }, select: { code: true } })).map((r) => r.code);
  const code = nextCode("R", existing);

  const today = new Date();
  const due = d.dueDate ? new Date(`${d.dueDate}T00:00:00+08:00`) : null;

  await prisma.$transaction(async (tx) => {
    const wp = await tx.workPackage.create({
      data: {
        projectId: project.id,
        code,
        subject: d.subject,
        typeId: type.id,
        statusId: status.id,
        startDate: today,
        dueDate: due ?? new Date(today.getTime() + 14 * 86400000),
      },
      select: { id: true },
    });
    await tx.riskDetail.create({
      data: {
        wpId: wp.id,
        category: d.category,
        probability: d.probability,
        impact: d.impact,
        level: d.level,
        response: d.response || null,
        raised: today,
        dueDate: due,
        status: "open",
      },
    });
    await tx.activity.create({ data: { projectId: project.id, actorId: user.id, action: "risk.create", targetType: "risk", targetId: wp.id, summary: `登记风险：${code} ${d.subject}` } });
    await tx.auditLog.create({ data: { actorId: user.id, action: "create_risk", targetType: "risk", targetId: wp.id, detail: `${code} ${d.subject}` } });
  });

  redirect("/risks?created=1");
}
