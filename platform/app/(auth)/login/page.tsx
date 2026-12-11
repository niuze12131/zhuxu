import { IconSprite } from "@/components/icons";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string; pending?: string; invited?: string; email?: string }>;
}) {
  const sp = await searchParams;
  const notice = sp.pending
    ? "注册已提交，等待管理员开通后即可登录。"
    : sp.invited
      ? `邀请已接受${sp.email ? `（${sp.email}）` : ""}，请用刚设置的密码登录。`
      : null;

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
          <p>使用用户名或工作邮箱登录项目管理平台</p>
        </header>

        {notice ? <div className="auth2-notice">{notice}</div> : null}
        <LoginForm next={sp.next ?? "/dashboard"} error={sp.error} defaultEmail={sp.email} />

        <footer className="auth2-foot">
          <span>没有账号？<a href="/register">注册</a></span>
          <a href="/register" className="tiny" style={{ display: "none" }}>注册</a>
          <span className="dim">v1.0</span>
        </footer>
      </div>
    </main>
  );
}
