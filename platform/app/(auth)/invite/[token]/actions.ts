"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { hashToken, inviteAcceptSchema } from "@/lib/domain/account";
import { projectRoleFor } from "@/lib/domain/roles";

export type InviteState = { error?: string };

export async function acceptInvite(_prev: InviteState, formData: FormData): Promise<InviteState> {
  const raw = String(formData.get("token") ?? "");
  if (!raw) return { error: "邀请链接无效" };

  const invite = await prisma.invitationToken.findUnique({ where: { tokenHash: hashToken(raw) } });
  if (!invite || invite.usedAt || invite.revokedAt) return { error: "邀请链接已失效，请让管理员重新生成" };
  if (invite.expiresAt < new Date()) return { error: "邀请链接已过期，请让管理员重新生成" };

  const parsed = inviteAcceptSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const existing = await prisma.user.findUnique({ where: { email: invite.email }, select: { id: true, disabledAt: true, globalRole: true } });
  if (existing && !existing.disabledAt) return { error: "该邮箱已有可用账号，请直接登录" };

  const passwordHash = await bcrypt.hash(d.password, 10);

  await prisma.$transaction(async (tx) => {
    const user = existing
      ? await tx.user.update({
          where: { id: existing.id },
          data: { name: d.name, passwordHash, disabledAt: null },
          select: { id: true },
        })
      : await tx.user.create({
          data: { name: d.name, email: invite.email, passwordHash, disabledAt: null },
          select: { id: true },
        });

    const already = await tx.projectMember.findFirst({ where: { projectId: invite.projectId, userId: user.id }, select: { id: true } });
    if (!already) {
      // 项目角色由账号的全局角色决定
      const roleCode = projectRoleFor(existing?.globalRole);
      const role = await tx.role.findUnique({ where: { code: roleCode }, select: { id: true } });
      if (!role) throw new Error("角色字典缺失");
      await tx.projectMember.create({ data: { projectId: invite.projectId, userId: user.id, roleId: role.id, jobTitle: null } });
    }

    await tx.invitationToken.update({ where: { id: invite.id }, data: { usedAt: new Date() } });
    await tx.auditLog.create({
      data: { actorId: user.id, action: "accept_invite", targetType: "invitation", targetId: invite.id, detail: `${invite.email} → ${invite.roleCode}` },
    });
  });

  redirect(`/login?invited=1&email=${encodeURIComponent(invite.email)}`);
}
