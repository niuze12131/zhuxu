"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { enqueueNotify } from "@/lib/notify/outbox";
import { setFlash } from "@/lib/flash";

export type DecideState = { ok?: boolean; error?: string };

const schema = z.object({
  id: z.coerce.number().int().positive(),
  decision: z.enum(["released", "rejected", "closed", "wont_fix"]),
  version: z.string().trim().min(1, "必须填写版本"),
  reason: z.string().trim().min(5, "说明至少 5 个字"),
});

export async function decideReqbug(_prev: DecideState, formData: FormData): Promise<DecideState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const { id, decision, version, reason } = parsed.data;

  const rec = await prisma.reqBugRecord.findUnique({ where: { id }, select: { projectId: true, code: true, kind: true, status: true, title: true, ownerId: true } });
  if (!rec) return { error: "记录不存在" };
  if (["released", "rejected", "closed", "wont_fix"].includes(rec.status)) return { error: "该记录已关闭" };

  const membership = await projectRole(user.id, rec.projectId);
  if (!membership) return { error: "无权访问该项目" };
  if (!can(membership.role, "reqbug.close", { isAdmin: user.isAdmin })) return { error: "当前角色不能关闭或拒绝" };

  await prisma.$transaction([
    prisma.reqBugRecord.update({ where: { id }, data: { status: decision, version, closedReason: reason } }),
    prisma.activity.create({
      data: { projectId: rec.projectId, actorId: user.id, action: "reqbug.close", targetType: "reqbug", targetId: id, summary: `${rec.code} → ${decision}（${version}）：${reason.slice(0, 40)}` },
    }),
    prisma.auditLog.create({
      data: { actorId: user.id, action: "close_reqbug", targetType: "reqbug", targetId: id, detail: `${decision} / ${version} / ${reason.slice(0, 80)}` },
    }),
  ]);

  await enqueueNotify({
    projectId: rec.projectId,
    recipients: [rec.ownerId],
    kind: "status",
    title: `${rec.kind === "requirement" ? "需求" : "缺陷"}${decision === "released" ? "已上线" : decision === "rejected" ? "已拒绝" : decision === "closed" ? "已关闭" : "不予修复"}：${rec.code}`,
    body: `${rec.title}\n版本：${version}\n结论：${reason}`,
    link: `/reqbug/${id}`,
    excludeUserId: user.id,
  });

  revalidatePath(`/reqbug/${id}`);
  revalidatePath("/reqbug");
  return { ok: true };
}

/* ---------------- 编辑与重开 ---------------- */

export type ReqbugEditState = { ok?: boolean; error?: string };

const editSchema = z.object({
  id: z.coerce.number().int().positive(),
  title: z.string().trim().min(2, "标题至少 2 个字").max(80),
  module: z.string().trim().min(1, "请填写模块").max(40),
  source: z.string().trim().min(1, "请填写来源").max(40),
  level: z.enum(["critical", "high", "mid", "low"]),
  ownerId: z.coerce.number().int().positive("请选择负责人"),
  expectAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  version: z.string().trim().max(20).optional(),
  description: z.string().trim().max(2000).optional(),
});

export async function updateReqbug(_prev: ReqbugEditState, formData: FormData): Promise<ReqbugEditState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const parsed = editSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const rec = await prisma.reqBugRecord.findUnique({ where: { id: d.id }, select: { projectId: true, kind: true, code: true, title: true } });
  if (!rec) return { error: "记录不存在" };

  const m = await projectRole(user.id, rec.projectId);
  if (!m || !can(m.role, "reqbug.manage", { isAdmin: user.isAdmin })) return { error: "当前角色不能编辑需求/缺陷" };

  const owner = await prisma.projectMember.findFirst({ where: { id: d.ownerId, projectId: rec.projectId }, select: { id: true } });
  if (!owner) return { error: "负责人不在该项目成员中" };

  await prisma.$transaction([
    prisma.reqBugRecord.update({
      where: { id: d.id },
      data: {
        title: d.title,
        module: d.module,
        source: d.source,
        priority: rec.kind === "requirement" ? d.level : null,
        severity: rec.kind === "bug" ? d.level : null,
        ownerId: owner.id,
        expectAt: d.expectAt ? new Date(`${d.expectAt}T00:00:00+08:00`) : null,
        version: d.version || null,
        description: d.description || null,
      },
    }),
    prisma.activity.create({
      data: { projectId: rec.projectId, actorId: user.id, action: "reqbug.update", targetType: "reqbug", targetId: d.id, summary: `更新${rec.kind === "requirement" ? "需求" : "缺陷"}：${rec.code}` },
    }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "update_reqbug", targetType: "reqbug", targetId: d.id, detail: d.title } }),
  ]);

  await setFlash("ok", "已保存");
  revalidatePath(`/reqbug/${d.id}`);
  revalidatePath("/reqbug");
  return { ok: true };
}

export async function reopenReqbug(_prev: ReqbugEditState, formData: FormData): Promise<ReqbugEditState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  const id = Number(formData.get("id"));
  if (!id) return { error: "缺少记录" };

  const rec = await prisma.reqBugRecord.findUnique({ where: { id }, select: { projectId: true, kind: true, code: true, status: true } });
  if (!rec) return { error: "记录不存在" };
  if (!["released", "rejected", "closed", "wont_fix"].includes(rec.status)) return { error: "该记录未关闭，无需重开" };

  const m = await projectRole(user.id, rec.projectId);
  if (!m || !can(m.role, "reqbug.close", { isAdmin: user.isAdmin })) return { error: "当前角色不能重开" };

  const next = rec.kind === "requirement" ? "confirmed" : "fixing";
  await prisma.$transaction([
    prisma.reqBugRecord.update({ where: { id }, data: { status: next, closedReason: null } }),
    prisma.activity.create({ data: { projectId: rec.projectId, actorId: user.id, action: "reqbug.reopen", targetType: "reqbug", targetId: id, summary: `重开${rec.kind === "requirement" ? "需求" : "缺陷"}：${rec.code}` } }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "reopen_reqbug", targetType: "reqbug", targetId: id, detail: rec.code } }),
  ]);

  await setFlash("ok", "已重开");
  revalidatePath(`/reqbug/${id}`);
  revalidatePath("/reqbug");
  return { ok: true };
}
