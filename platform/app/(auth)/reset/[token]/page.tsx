import Link from "next/link";
import { prisma } from "@/lib/db";
import { hashToken, RESET_TTL_MINUTES } from "@/lib/domain/account";
import { IconSprite } from "@/components/icons";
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
    <main className="auth2">
      <IconSprite />
      <div className="auth2-box">
        <header className="auth2-head">
          <div className="auth2-lockup">
            <span className="brand-mark auth2-mark">筑</span>
            <span className="brand-text">
              <strong>筑序</strong>
              <span>ZHUXU · PM</span>
            </span>
          </div>
          <h1>{valid ? "设置新密码" : "链接不可用"}</h1>
          <p>
            {valid
              ? `${row!.user.name}（${row!.user.email}）· 链接 ${RESET_TTL_MINUTES} 分钟内有效`
              : "链接已过期或已被使用，请重新申请重置"}
          </p>
          <p className="tiny dim" style={{ marginTop: 4 }}>
            {valid ? "" : `如果刚刚生成链接就打开仍提示失效，请让管理员重新生成一次。`}
          </p>
        </header>

        {valid ? <ResetForm token={token} /> : null}

        <footer className="auth2-foot">
          <Link href="/forgot" className="tiny">重新申请</Link>
          <Link href="/login" className="tiny">返回登录</Link>
        </footer>
      </div>
    </main>
  );
}
