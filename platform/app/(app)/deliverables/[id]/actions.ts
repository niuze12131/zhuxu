"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { enqueueNotify } from "@/lib/notify/outbox";
import { setFlash } from "@/lib/flash";
import { redirect } from "next/navigation";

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
  if (!can(m.role, "acceptance.record", { isAdmin: user.isAdmin })) return { error: "当前角色不能录入验收结果" };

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
    excludeUserId: user.id,
  });

  revalidatePath(`/deliverables/${id}`);
  revalidatePath("/deliverables");
  return { ok: true };
}

/* ---------------- 编辑 / 删除 / 作废 ---------------- */

export type DeliverableEditState = { ok?: boolean; error?: string; deleted?: boolean };

const editSchema = z.object({
  id: z.coerce.number().int().positive(),
  title: z.string().trim().min(2, "名称至少 2 个字").max(80),
  kind: z.enum(["document", "hardware", "acceptance", "other"]),
  plannedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  ownerId: z.coerce.number().int().positive("请选择负责人"),
  workPackageId: z.coerce.number().int().positive("请选择关联工作包"),
});

async function editGuard(id: number) {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" as const };
  const d = await prisma.deliverable.findUnique({ where: { id }, select: { projectId: true, status: true, title: true, acceptedAt: true } });
  if (!d || d.acceptedAt) return { error: "交付物不存在或已验收" as const };
  const m = await projectRole(user.id, d.projectId);
  if (!m || !can(m.role, "acceptance.record", { isAdmin: user.isAdmin })) return { error: "当前角色不能修改交付物" as const };
  return { user, d };
}

export async function updateDeliverable(_prev: DeliverableEditState, formData: FormData): Promise<DeliverableEditState> {
  const parsed = editSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;
  const g = await editGuard(d.id);
  if ("error" in g) return { error: g.error ?? "操作未生效" };

  const owner = await prisma.projectMember.findFirst({ where: { id: d.ownerId, projectId: g.d.projectId }, select: { id: true } });
  if (!owner) return { error: "负责人不在该项目成员中" };
  const wp = await prisma.workPackage.findFirst({ where: { id: d.workPackageId, projectId: g.d.projectId, deletedAt: null }, select: { id: true } });
  if (!wp) return { error: "关联工作包不存在" };

  await prisma.$transaction([
    prisma.deliverable.update({
      where: { id: d.id },
      data: { title: d.title, kind: d.kind, plannedDate: new Date(`${d.plannedDate}T00:00:00+08:00`), ownerId: owner.id, workPackageId: wp.id },
    }),
    prisma.activity.create({ data: { projectId: g.d.projectId, actorId: g.user.id, action: "deliverable.update", targetType: "deliverable", targetId: d.id, summary: `更新交付物：${d.title}` } }),
    prisma.auditLog.create({ data: { actorId: g.user.id, action: "update_deliverable", targetType: "deliverable", targetId: d.id, detail: d.title } }),
  ]);

  await setFlash("ok", "交付物已更新");
  revalidatePath(`/deliverables/${d.id}`);
  revalidatePath("/deliverables");
  return { ok: true };
}

export async function deleteDeliverable(formData: FormData): Promise<void> {
  const id = Number(formData.get("id"));
  const g = await editGuard(id);
  if ("error" in g) { await setFlash("error", g.error ?? "操作未生效"); return; }

  await prisma.$transaction([
    prisma.deliverable.update({ where: { id }, data: { deletedAt: new Date() } }),
    prisma.activity.create({ data: { projectId: g.d.projectId, actorId: g.user.id, action: "deliverable.delete", targetType: "deliverable", targetId: id, summary: `删除交付物：${g.d.title}` } }),
    prisma.auditLog.create({ data: { actorId: g.user.id, action: "delete_deliverable", targetType: "deliverable", targetId: id, detail: g.d.title } }),
  ]);

  await setFlash("ok", "交付物已删除");
  revalidatePath("/deliverables");
  redirect("/deliverables");
}

/** 作废验收：回到待提交，可重新走一遍验收 */
export async function voidDeliverable(formData: FormData): Promise<void> {
  const id = Number(formData.get("id"));
  const user = await getSessionUser();
  if (!user) { await setFlash("error", "登录已过期"); return; }
  const d = await prisma.deliverable.findUnique({ where: { id }, select: { projectId: true, status: true, title: true, acceptedAt: true } });
  if (!d) { await setFlash("error", "交付物不存在"); return; }
  if (d.status !== "accepted") { await setFlash("error", "只有已验收的交付物可以作废"); return; }

  const m = await projectRole(user.id, d.projectId);
  if (!m || !can(m.role, "acceptance.record", { isAdmin: user.isAdmin })) { await setFlash("error", "当前角色不能作废验收"); return; }

  await prisma.$transaction([
    prisma.deliverable.update({ where: { id }, data: { status: "pending", acceptedAt: null, submittedAt: null, rejectReason: "验收已作废，需重新提交" } }),
    prisma.activity.create({ data: { projectId: d.projectId, actorId: user.id, action: "deliverable.void", targetType: "deliverable", targetId: id, summary: `作废验收：${d.title}` } }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "void_deliverable_acceptance", targetType: "deliverable", targetId: id, detail: d.title } }),
  ]);

  await setFlash("ok", "验收已作废，可重新提交");
  revalidatePath(`/deliverables/${id}`);
  revalidatePath("/deliverables");
}

/* ---------------- 验收支撑材料（文档库关联） ---------------- */

export type MaterialState = { ok?: boolean; error?: string };

async function docLinkGuard(deliverableId: number, documentId: number) {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" as const };
  const d = await prisma.deliverable.findUnique({ where: { id: deliverableId }, select: { projectId: true } });
  if (!d) return { error: "交付物不存在" as const };
  const m = await projectRole(user.id, d.projectId);
  if (!m || !can(m.role, "acceptance.record", { isAdmin: user.isAdmin })) return { error: "当前角色不能维护支撑材料" as const };
  const doc = await prisma.document.findFirst({ where: { id: documentId, projectId: d.projectId, deletedAt: null }, select: { id: true } });
  if (!doc) return { error: "文档不存在或不属于当前项目" as const };
  return { user, deliverable: d };
}

export async function linkDocument(_prev: MaterialState, formData: FormData): Promise<MaterialState> {
  const deliverableId = Number(formData.get("deliverableId"));
  const documentId = Number(formData.get("documentId"));
  if (!deliverableId || !documentId) return { error: "请选择文档" };
  const g = await docLinkGuard(deliverableId, documentId);
  if ("error" in g) return { error: g.error ?? "操作未生效" };

  await prisma.deliverableDocument.upsert({
    where: { deliverableId_documentId: { deliverableId, documentId } },
    update: {},
    create: { deliverableId, documentId },
  });
  await prisma.auditLog.create({ data: { actorId: g.user.id, action: "link_deliverable_document", targetType: "deliverable", targetId: deliverableId, detail: `document ${documentId}` } });
  revalidatePath(`/deliverables/${deliverableId}`);
  revalidatePath("/deliverables");
  return { ok: true };
}

export async function unlinkDocument(formData: FormData): Promise<void> {
  const id = Number(formData.get("id"));
  const link = await prisma.deliverableDocument.findUnique({ where: { id }, select: { deliverableId: true, deliverable: { select: { projectId: true } } } });
  if (!link) return;
  const user = await getSessionUser();
  if (!user) return;
  const m = await projectRole(user.id, link.deliverable.projectId);
  if (!m || !can(m.role, "acceptance.record", { isAdmin: user.isAdmin })) { await setFlash("error", "当前角色不能维护支撑材料"); return; }

  await prisma.deliverableDocument.delete({ where: { id } });
  await setFlash("ok", "已解除关联");
  revalidatePath(`/deliverables/${link.deliverableId}`);
  revalidatePath("/deliverables");
}

export async function createAndLinkDocument(_prev: MaterialState, formData: FormData): Promise<MaterialState> {
  const deliverableId = Number(formData.get("deliverableId"));
  const title = String(formData.get("title") ?? "").trim();
  const category = String(formData.get("category") ?? "acceptance");
  if (!deliverableId) return { error: "缺少交付物" };
  if (title.length < 2) return { error: "文档标题至少 2 个字" };

  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  const d = await prisma.deliverable.findUnique({ where: { id: deliverableId }, select: { projectId: true } });
  if (!d) return { error: "交付物不存在" };
  const m = await projectRole(user.id, d.projectId);
  if (!m || !can(m.role, "doc.manage", { isAdmin: user.isAdmin })) return { error: "当前角色不能新建文档" };

  const doc = await prisma.$transaction(async (tx) => {
    const created = await tx.document.create({ data: { projectId: d.projectId, title, category, version: "1" } });
    await tx.deliverableDocument.create({ data: { deliverableId, documentId: created.id } });
    await tx.auditLog.create({ data: { actorId: user.id, action: "create_deliverable_document", targetType: "deliverable", targetId: deliverableId, detail: title } });
    return created;
  });

  revalidatePath(`/deliverables/${deliverableId}`);
  revalidatePath("/docs");
  revalidatePath("/deliverables");
  return { ok: true };
}
