"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { enqueueNotify } from "@/lib/notify/outbox";

export type ActionState = { ok?: boolean; error?: string };

export async function submitDeliverable(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  const id = Number(formData.get("id"));
  const d = await prisma.deliverable.findUnique({ where: { id }, select: { projectId: true, status: true, title: true, ownerId: true } });
  if (!d) return { error: "交付物不存在" };
  if (!["pending", "rejected"].includes(d.status)) return { error: "当前状态不能提交" };

  const m = await projectRole(user.id, d.projectId);
  if (!m) return { error: "无权访问该项目" };
  if (!can(m.role, "deliverable.submit", { isAdmin: user.isAdmin, isOwner: d.ownerId === user.id })) return { error: "只能提交自己负责的交付物" };

  await prisma.$transaction([
    prisma.deliverable.update({ where: { id }, data: { status: "submitted", submittedAt: new Date() } }),
    prisma.activity.create({ data: { projectId: d.projectId, actorId: user.id, action: "deliverable.submit", targetType: "deliverable", targetId: id, summary: `提交验收：${d.title}` } }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "submit_deliverable", targetType: "deliverable", targetId: id } }),
  ]);
  revalidatePath(`/deliverables/${id}`);
  revalidatePath("/deliverables");
  return { ok: true };
}

const acceptSchema = z.object({
  id: z.coerce.number().int().positive(),
  result: z.enum(["pass", "conditional", "fail"]),
  signerName: z.string().trim().optional(),
  issues: z.string().trim().optional(),
});

export async function acceptDeliverable(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  const parsed = acceptSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "参数不合法" };
  const { id, result, signerName, issues } = parsed.data;

  if (result !== "pass" && (!issues || issues.length < 3)) return { error: "不通过 / 有条件通过必须填写遗留问题" };

  const d = await prisma.deliverable.findUnique({ where: { id }, select: { projectId: true, status: true, title: true, ownerId: true } });
  if (!d) return { error: "交付物不存在" };
  if (d.status !== "submitted") return { error: "只有「待验收」的交付物可以录入结果" };

  const m = await projectRole(user.id, d.projectId);
  if (!m) return { error: "无权访问该项目" };
  if (!can(m.role, "acceptance.record", { isAdmin: user.isAdmin })) return { error: "仅项目经理可录入验收结果" };

  const acceptedAt = new Date();
  const nextStatus = result === "pass" ? "accepted" : result === "conditional" ? "accepted" : "rejected";

  await prisma.$transaction(async (tx) => {
    await tx.deliverable.update({ where: { id }, data: { status: nextStatus, acceptedAt: result === "fail" ? null : acceptedAt, rejectReason: result === "fail" ? issues ?? null : null } });
    await tx.acceptanceRecord.create({ data: { deliverableId: id, acceptedBy: user.id, acceptedAt, result, signerName, issues } });
    await tx.activity.create({ data: { projectId: d.projectId, actorId: user.id, action: "deliverable.accept", targetType: "deliverable", targetId: id, summary: `录入验收结果：${result}` } });
    await tx.auditLog.create({ data: { actorId: user.id, action: "accept_deliverable", targetType: "deliverable", targetId: id, detail: result } });

    // 首次「通过」自动写入质保期
    if (result === "pass") {
      const project = await tx.project.findUnique({ where: { id: d.projectId }, select: { warrantyStart: true } });
      if (project && !project.warrantyStart) {
        const end = new Date(acceptedAt);
        end.setMonth(end.getMonth() + 12);
        await tx.project.update({ where: { id: d.projectId }, data: { warrantyStart: acceptedAt, warrantyEnd: end } });
      }
    }
  });

  await enqueueNotify({
    projectId: d.projectId,
    recipients: [d.ownerId],
    kind: "status",
    title: `交付物验收结果：${result === "pass" ? "通过" : result === "conditional" ? "有条件通过" : "不通过"}`,
    body: `${d.title}${issues ? "\n遗留问题：" + issues : ""}`,
    link: `/deliverables/${id}`,
  });

  revalidatePath(`/deliverables/${id}`);
  revalidatePath("/deliverables");
  return { ok: true };
}
