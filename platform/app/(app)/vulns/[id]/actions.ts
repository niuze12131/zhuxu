"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { enqueueNotify } from "@/lib/notify/outbox";
import { setFlash } from "@/lib/flash";

export type CloseState = { ok?: boolean; error?: string };

const schema = z.object({
  id: z.coerce.number().int().positive(),
  retestResult: z.string().trim().min(5, "复测结论至少 5 个字"),
});

export async function closeVuln(_prev: CloseState, formData: FormData): Promise<CloseState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const { id, retestResult } = parsed.data;

  const vuln = await prisma.vulnRecord.findUnique({ where: { id }, select: { projectId: true, code: true, status: true, title: true, ownerId: true } });
  if (!vuln) return { error: "漏洞不存在" };
  if (["closed", "accepted"].includes(vuln.status)) return { error: "该漏洞已关闭" };

  const membership = await projectRole(user.id, vuln.projectId);
  if (!membership) return { error: "无权访问该项目" };
  if (!can(membership.role, "vuln.close", { isAdmin: user.isAdmin })) return { error: "当前角色不能关闭漏洞" };

  await prisma.$transaction([
    prisma.vulnRecord.update({ where: { id }, data: { status: "closed", retestResult, closedAt: new Date() } }),
    prisma.activity.create({
      data: { projectId: vuln.projectId, actorId: user.id, action: "vuln.close", targetType: "vuln", targetId: id, summary: `关闭漏洞 ${vuln.code}，复测结论：${retestResult.slice(0, 40)}` },
    }),
    prisma.auditLog.create({
      data: { actorId: user.id, action: "close_vuln", targetType: "vuln", targetId: id, detail: retestResult.slice(0, 100) },
    }),
  ]);

  await enqueueNotify({
    projectId: vuln.projectId,
    recipients: [vuln.ownerId],
    kind: "status",
    title: `漏洞已关闭：${vuln.code}`,
    body: `${vuln.title}\n复测结论：${retestResult}`,
    link: `/vulns/${id}`,
    excludeUserId: user.id,
  });

  revalidatePath(`/vulns/${id}`);
  revalidatePath("/vulns");
  return { ok: true };
}

/* ---------------- 编辑与风险接受 ---------------- */

export type VulnEditState = { ok?: boolean; error?: string };

const editSchema = z.object({
  id: z.coerce.number().int().positive(),
  title: z.string().trim().min(2, "标题至少 2 个字").max(80),
  source: z.string().trim().min(1).max(40),
  asset: z.string().trim().min(1).max(60),
  type: z.string().trim().min(1).max(40),
  level: z.enum(["critical", "high", "mid", "low"]),
  cvss: z.coerce.number().min(0).max(10).optional().or(z.literal("")),
  ownerId: z.coerce.number().int().positive("请选择负责人"),
  dueAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  plan: z.string().trim().max(1000).optional(),
  description: z.string().trim().max(2000).optional(),
});

export async function updateVuln(_prev: VulnEditState, formData: FormData): Promise<VulnEditState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };

  const parsed = editSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const v = await prisma.vulnRecord.findUnique({ where: { id: d.id }, select: { projectId: true, code: true } });
  if (!v) return { error: "漏洞不存在" };

  const m = await projectRole(user.id, v.projectId);
  if (!m || !can(m.role, "vuln.manage", { isAdmin: user.isAdmin })) return { error: "当前角色不能编辑漏洞" };

  const owner = await prisma.projectMember.findFirst({ where: { id: d.ownerId, projectId: v.projectId }, select: { id: true } });
  if (!owner) return { error: "负责人不在该项目成员中" };

  await prisma.$transaction([
    prisma.vulnRecord.update({
      where: { id: d.id },
      data: {
        title: d.title, source: d.source, asset: d.asset, type: d.type, level: d.level,
        cvss: d.cvss === "" || d.cvss === undefined ? null : Number(d.cvss),
        ownerId: owner.id,
        dueAt: new Date(`${d.dueAt}T00:00:00+08:00`),
        plan: d.plan || null,
        ...(d.description ? { description: d.description } : {}),
      },
    }),
    prisma.activity.create({ data: { projectId: v.projectId, actorId: user.id, action: "vuln.update", targetType: "vuln", targetId: d.id, summary: `更新漏洞：${v.code}` } }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "update_vuln", targetType: "vuln", targetId: d.id, detail: d.title } }),
  ]);

  await setFlash("ok", "漏洞已更新");
  revalidatePath(`/vulns/${d.id}`);
  revalidatePath("/vulns");
  return { ok: true };
}

/** 风险接受：关闭但不算修复，需填理由 */
export async function acceptVuln(_prev: VulnEditState, formData: FormData): Promise<VulnEditState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  const id = Number(formData.get("id"));
  const reason = String(formData.get("reason") ?? "").trim();
  if (!id) return { error: "缺少漏洞" };
  if (reason.length < 5) return { error: "风险接受需填写至少 5 个字的理由" };

  const v = await prisma.vulnRecord.findUnique({ where: { id }, select: { projectId: true, code: true, status: true } });
  if (!v) return { error: "漏洞不存在" };
  if (["closed", "accepted"].includes(v.status)) return { error: "漏洞已关闭" };

  const m = await projectRole(user.id, v.projectId);
  if (!m || !can(m.role, "vuln.close", { isAdmin: user.isAdmin })) return { error: "当前角色不能接受风险" };

  await prisma.$transaction([
    prisma.vulnRecord.update({ where: { id }, data: { status: "accepted", plan: reason, closedAt: new Date() } }),
    prisma.activity.create({ data: { projectId: v.projectId, actorId: user.id, action: "vuln.accept", targetType: "vuln", targetId: id, summary: `风险接受：${v.code}` } }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "accept_vuln_risk", targetType: "vuln", targetId: id, detail: reason.slice(0, 80) } }),
  ]);

  await setFlash("ok", "已标记为风险接受");
  revalidatePath(`/vulns/${id}`);
  revalidatePath("/vulns");
  return { ok: true };
}
