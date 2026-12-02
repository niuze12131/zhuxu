import Link from "next/link";
import { prisma } from "@/lib/db";
import { IconSprite } from "@/components/icons";
import { RegisterForm } from "./form";

export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const org = await prisma.organization.findUnique({ where: { id: 1 }, select: { name: true, allowSelfRegister: true } });
  const allowed = org?.allowSelfRegister ?? true;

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
          <h1>注册</h1>
          <p>{allowed ? "填写信息申请账号，管理员开通后即可登录" : "当前未开放自助注册"}</p>
        </header>

        {allowed ? <RegisterForm /> : null}

        <footer className="auth2-foot">
          <Link href="/login" className="tiny">← 返回登录</Link>
          <span className="dim">v1.0</span>
        </footer>
      </div>
    </main>
  );
}
