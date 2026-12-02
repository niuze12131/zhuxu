import Link from "next/link";
import { prisma } from "@/lib/db";
import { hashToken } from "@/lib/domain/account";
import { IconSprite } from "@/components/icons";
import { InviteForm } from "./form";

export const dynamic = "force-dynamic";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const invite = await prisma.invitationToken.findUnique({
    where: { tokenHash: hashToken(token) },
    select: { email: true, roleCode: true, expiresAt: true, usedAt: true, revokedAt: true, project: { select: { name: true } } },
  });

  const valid = invite && !invite.usedAt && !invite.revokedAt && invite.expiresAt > new Date();
  const roleName = invite?.roleCode === "pm" ? "项目经理" : invite?.roleCode === "viewer" ? "只读观察者" : "成员";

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
          <h1>{valid ? "接受邀请" : "邀请不可用"}</h1>
          <p>
            {valid
              ? `${invite!.email} 受邀加入「${invite!.project.name}」，角色：${roleName}`
              : "链接已过期、已被使用或已被撤销，请联系项目管理员重新发送"}
          </p>
        </header>

        {valid ? <InviteForm token={token} email={invite!.email} /> : null}

        <footer className="auth2-foot">
          <Link href="/login" className="tiny">← 返回登录</Link>
          <span className="dim">v1.0</span>
        </footer>
      </div>
    </main>
  );
}
