"use server";

import { prisma } from "@/lib/db";
import { hashToken, newToken, requestResetSchema, RESET_TTL_MINUTES } from "@/lib/domain/account";

export type ForgotState = { ok?: boolean; error?: string; message?: string };

/**
 * 申请重置：无论邮箱是否存在都返回同样的提示（避免枚举账号）。
 * 无邮件通道时，管理员可在「平台设置 → 成员与权限」为成员生成重置链接。
 */
export async function requestReset(_prev: ForgotState, formData: FormData): Promise<ForgotState> {
  const parsed = requestResetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "邮箱格式不正确" };

  const user = await prisma.user.findUnique({ where: { email: parsed.data.email }, select: { id: true, disabledAt: true } });

  if (user && !user.disabledAt) {
    const raw = newToken();
    const recent = await prisma.passwordResetToken.findFirst({
      where: { userId: user.id, usedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: "desc" },
      select: { createdAt: true },
    });
    // 同一账号 60 秒内只生成一次，避免刷接口
    if (!recent || Date.now() - recent.createdAt.getTime() > 60_000) {
      await prisma.$transaction([
        prisma.passwordResetToken.create({
          data: { userId: user.id, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + RESET_TTL_MINUTES * 60_000) },
        }),
        prisma.auditLog.create({ data: { actorId: user.id, action: "request_reset", targetType: "user", targetId: user.id } }),
      ]);
      // 有邮件通道时投递链接；没有则依赖管理员线下发送
      const cfg = await prisma.integrationConfig.findUnique({ where: { id: 1 }, select: { enabled: true, channel: true } });
      if (cfg?.enabled && cfg.channel !== "simulated") {
        await prisma.outbox.create({
          data: {
            channel: "email",
            to: parsed.data.email,
            subject: "筑序 · 密码重置",
            body: `请在 ${RESET_TTL_MINUTES} 分钟内打开：/reset/${raw}`,
          },
        });
      }
    }
  }

  return { ok: true, message: "如果该邮箱已开通账号，重置链接已生成。请联系管理员获取，或在邮箱中查收。" };
}
