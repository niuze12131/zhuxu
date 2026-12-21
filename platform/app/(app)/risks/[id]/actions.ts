"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { setFlash } from "@/lib/flash";
import { fmtMD } from "@/lib/format";
import { notifyWorkPackage } from "@/lib/notify/work-packages";

export type RiskEditState = { ok?: boolean; error?: string };

const schema = z.object({
  riskId: z.coerce.number().int().positive(),
  subject: z.string().trim().min(2, "风险描述至少 2 个字").max(80),
  category: z.enum(["risk", "issue"]),
  level: z.enum(["severe", "high", "mid"]),
  status: z.enum(["watching", "mitigated", "handling", "pending", "closed"]),
  probability: z.coerce.number().int().min(0).max(5).optional().or(z.literal("")),
  impact: z.coerce.number().int().min(0).max(5).optional().or(z.literal("")),
  response: z.string().trim().max(500).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
});

export async function updateRisk(_prev: RiskEditState, formData: FormData): Promise<RiskEditState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const risk = await prisma.riskDetail.findUnique({
    where: { id: d.riskId },
    select: { wpId: true, category: true, status: true, wp: { select: { id: true, projectId: true, subject: true, code: true, dueDate: true } } },
  });
  if (!risk) return { error: "风险记录不存在" };

  const m = await projectRole(user.id, risk.wp.projectId);
  if (!m || !can(m.role, "risk.manage", { isAdmin: user.isAdmin })) return { error: "当前角色不能编辑风险" };

  const due = d.dueDate ? new Date(`${d.dueDate}T00:00:00+08:00`) : null;
  const probability = d.probability === "" || d.probability === undefined ? null : Number(d.probability);
  const impact = d.impact === "" || d.impact === undefined ? null : Number(d.impact);

  await prisma.$transaction([
    prisma.riskDetail.update({
      where: { id: d.riskId },
      data: {
        category: d.category,
        level: d.level,
        status: d.status,
        probability,
        impact,
        response: d.response || null,
        dueDate: due,
      },
    }),
    prisma.workPackage.update({ where: { id: risk.wpId }, data: { subject: d.subject, ...(due ? { dueDate: due } : {}) } }),
    prisma.activity.create({
      data: {
        projectId: risk.wp.projectId, actorId: user.id, action: "risk.update", targetType: "risk", targetId: d.riskId,
        summary: `更新风险：${d.subject} · ${d.status}`,
      },
    }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "update_risk", targetType: "risk", targetId: d.riskId, detail: d.subject } }),
  ]);

  // 风险编辑会同步改工作包标题/截止日期；有实际变化时通知关注者与负责人
  const changes: string[] = [];
  if (d.subject !== risk.wp.subject) changes.push(`标题：${risk.wp.subject} → ${d.subject}`);
  if (due && (risk.wp.dueDate?.getTime() ?? null) !== due.getTime()) {
    changes.push(`截止日期：${fmtMD(risk.wp.dueDate)} → ${fmtMD(due)}`);
  }
  if (changes.length) {
    await notifyWorkPackage({
      wpId: risk.wp.id,
      actorId: user.id,
      kind: "status",
      title: `工作包更新：${risk.wp.code} ${d.subject}`,
      body: changes.join("\n"),
    });
  }

  await setFlash("ok", "风险已更新");
  revalidatePath(`/risks/${d.riskId}`);
  revalidatePath("/risks");
  return { ok: true };
}
