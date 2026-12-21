import Link from "next/link";
import { prisma } from "@/lib/db";
import { hashToken, RESET_TTL_MINUTES } from "@/lib/domain/account";
import { AuthShell } from "@/components/auth-shell";
import { ResetForm } from "./form";

export const dynamic = "force-dynamic";

export default async function ResetPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let raw = token;
  try { raw = decodeURIComponent(token); } catch { /* 保持原值 */ }
  raw = raw.trim();

  const findToken = () =>
    prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(raw) },
      select: { usedAt: true, expiresAt: true, user: { select: { name: true, email: true } } },
    });

  let row = await findToken().catch(() => null);
  if (!row) {
    // 生产环境偶发瞬时读失败：短暂重试一次再判定失效
    await new Promise((r) => setTimeout(r, 150));
    row = await findToken().catch(() => null);
  }

  const valid = row && !row.usedAt && row.expiresAt > new Date();

  return (
    <AuthShell
      title={valid ? "设置新密码" : "链接不可用"}
      subtitle={
        valid
          ? `${row!.user.name}（${row!.user.email}）· 链接 ${RESET_TTL_MINUTES} 分钟内有效`
          : "链接已过期或已被使用，请重新申请重置"
      }
      footer={<><Link href="/forgot" className="tiny">重新申请</Link><Link href="/login" className="tiny">返回登录</Link></>}
    >
      {valid ? <ResetForm token={token} /> : null}
    </AuthShell>
  );
}
