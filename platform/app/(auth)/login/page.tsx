import { IconSprite } from "@/components/icons";
import { LoginForm } from "./login-form";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const sp = await searchParams;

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
          <h1>登录</h1>
          <p>使用工作邮箱登录项目管理平台</p>
        </header>

        <LoginForm next={sp.next ?? "/dashboard"} error={sp.error} />

        <footer className="auth2-foot">
          <span>© 2026 筑序 · 项目管理平台</span>
          <span className="dim">v1.0</span>
        </footer>
      </div>
    </main>
  );
}
