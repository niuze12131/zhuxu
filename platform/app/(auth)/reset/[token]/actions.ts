"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { hashToken, resetAcceptSchema, RESET_TTL_MINUTES } from "@/lib/domain/account";

export type ResetState = { error?: string };

export async function acceptReset(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const raw = String(formData.get("token") ?? "");
  if (!raw) return { error: "重置链接无效" };

  const token = await prisma.passwordResetToken.findUnique({ where: { tokenHash: hashToken(raw) } });
  if (!token || token.usedAt) return { error: "重置链接已失效，请重新申请" };
  if (token.expiresAt < new Date()) return { error: `重置链接已过期（有效期 ${RESET_TTL_MINUTES} 分钟），请重新申请` };

  const parsed = resetAcceptSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };

  const hash = await bcrypt.hash(parsed.data.password, 10);

  await prisma.$transaction([
    prisma.user.update({ where: { id: token.userId }, data: { passwordHash: hash, disabledAt: null } }),
    prisma.passwordResetToken.update({ where: { id: token.id }, data: { usedAt: new Date() } }),
    // 改密后所有会话失效，需要重新登录
    prisma.userSession.updateMany({ where: { userId: token.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
    prisma.auditLog.create({ data: { actorId: token.userId, action: "reset_password", targetType: "user", targetId: token.userId } }),
  ]);

  redirect("/login?reset=1");
}
