import Link from "next/link";
import { IconSprite } from "@/components/icons";
import { ForgotForm } from "./form";

export const dynamic = "force-dynamic";

export default function ForgotPage() {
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
          <h1>重置密码</h1>
          <p>填写账号邮箱，我们会生成一次性重置链接</p>
        </header>

        <ForgotForm />

        <footer className="auth2-foot">
          <Link href="/login" className="tiny">← 返回登录</Link>
          <span className="dim">v1.0</span>
        </footer>
      </div>
    </main>
  );
}
