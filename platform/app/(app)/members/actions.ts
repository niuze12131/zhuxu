"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";

async function guard(projectId: number) {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" as const };
  const m = await projectRole(user.id, projectId);
  if (!m) return { error: "无权访问该项目" as const };
  if (!can(m.role, "member.manage", { isAdmin: user.isAdmin })) return { error: "只有项目经理可以管理成员" as const };
  return { user, role: m.role };
}

/** 项目里现任项目经理数量 */
async function pmCount(projectId: number, excludeMemberId?: number) {
  return prisma.projectMember.count({
    where: { projectId, role: { code: "pm" }, ...(excludeMemberId ? { id: { not: excludeMemberId } } : {}) },
  });
}

export async function addMember(formData: FormData): Promise<void> {
  const projectId = Number(formData.get("projectId"));
  const userId = Number(formData.get("userId"));
  const roleCode = String(formData.get("role") ?? "member");
  const jobTitle = String(formData.get("jobTitle") ?? "").trim() || null;
  if (!projectId || !userId) return;

  const g = await guard(projectId);
  if ("error" in g) return;

  const role = await prisma.role.findUnique({ where: { code: roleCode }, select: { id: true } });
  if (!role) return;

  const exists = await prisma.projectMember.findFirst({ where: { projectId, userId }, select: { id: true } });
  if (exists) return;

  await prisma.$transaction([
    prisma.projectMember.create({ data: { projectId, userId, roleId: role.id, jobTitle } }),
    prisma.auditLog.create({ data: { actorId: g.user.id, action: "add_member", targetType: "project", targetId: projectId, detail: `用户#${userId} → ${roleCode}` } }),
    prisma.activity.create({ data: { projectId, actorId: g.user.id, action: "member.add", targetType: "project", targetId: projectId, summary: `加入项目成员` } }),
  ]);
  revalidatePath("/members");
}

export type MemberActionResult = { ok?: boolean; error?: string };

export async function changeMemberRole(formData: FormData): Promise<MemberActionResult> {
  const projectId = Number(formData.get("projectId"));
  const memberId = Number(formData.get("memberId"));
  const roleCode = String(formData.get("role") ?? "");
  if (!projectId || !memberId || !roleCode) return { error: "参数不完整" };

  const g = await guard(projectId);
  if ("error" in g) return { error: g.error };

  const member = await prisma.projectMember.findFirst({
    where: { id: memberId, projectId },
    select: { id: true, role: { select: { code: true } }, user: { select: { name: true } } },
  });
  if (!member) return { error: "成员不存在" };

  // 不允许把最后一名项目经理降级
  if (member.role.code === "pm" && roleCode !== "pm" && (await pmCount(projectId, member.id)) === 0) {
    return { error: "项目至少保留一名项目经理" };
  }

  const role = await prisma.role.findUnique({ where: { code: roleCode }, select: { id: true, name: true } });
  if (!role) return { error: "角色不存在" };

  await prisma.$transaction([
    prisma.projectMember.update({ where: { id: member.id }, data: { roleId: role.id } }),
    prisma.auditLog.create({
      data: { actorId: g.user.id, action: "change_member_role", targetType: "project", targetId: projectId, detail: `${member.user.name}: ${member.role.code} → ${roleCode}` },
    }),
  ]);
  revalidatePath("/members");
  return { ok: true };
}

export async function removeMember(formData: FormData): Promise<void> {
  const projectId = Number(formData.get("projectId"));
  const memberId = Number(formData.get("memberId"));
  if (!projectId || !memberId) return;

  const g = await guard(projectId);
  if ("error" in g) return;

  const member = await prisma.projectMember.findFirst({
    where: { id: memberId, projectId },
    select: { id: true, role: { select: { code: true } }, user: { select: { name: true } } },
  });
  if (!member) return;

  // 最后一名项目经理不能移除
  if (member.role.code === "pm" && (await pmCount(projectId, member.id)) === 0) return;
  // 不能把自己移除（避免把自己锁在外面）
  const self = await prisma.projectMember.findFirst({ where: { projectId, userId: g.user.id }, select: { id: true } });
  if (self?.id === member.id) return;

  await prisma.$transaction([
    prisma.projectMember.delete({ where: { id: member.id } }),
    prisma.auditLog.create({ data: { actorId: g.user.id, action: "remove_member", targetType: "project", targetId: projectId, detail: member.user.name } }),
  ]);
  revalidatePath("/members");
}

/** 生成邀请链接（不发送邮件，管理员复制链接给对方） */
export async function createInvite(formData: FormData): Promise<void> {
  const projectId = Number(formData.get("projectId"));
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const roleCode = String(formData.get("role") ?? "member");
  const days = Number(formData.get("days") ?? 7);
  if (!projectId || !email) return;

  const g = await guard(projectId);
  if ("error" in g) return;

  const { hashToken, newToken } = await import("@/lib/domain/account");
  const role = await prisma.role.findUnique({ where: { code: roleCode }, select: { id: true, code: true } });
  if (!role) return;

  const raw = newToken();
  await prisma.$transaction([
    prisma.invitationToken.create({
      data: {
        email,
        roleCode: role.code,
        projectId,
        tokenHash: hashToken(raw),
        expiresAt: new Date(Date.now() + Math.min(30, Math.max(1, days)) * 86400000),
        createdBy: g.user.id,
      },
    }),
    prisma.auditLog.create({
      data: { actorId: g.user.id, action: "create_invite", targetType: "project", targetId: projectId, detail: `${email} → ${role.code}` },
    }),
  ]);

  revalidatePath("/members");
  redirect(`/members?invite=${encodeURIComponent(raw)}&email=${encodeURIComponent(email)}`);
}
