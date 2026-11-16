import { login } from "./actions";

export default function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  return <LoginForm searchParams={searchParams} />;
}

async function LoginForm({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const sp = await searchParams;
  return (
    <main className="auth-wrap">
      <div className="auth-card">
        <div className="brand" style={{ padding: 0, marginBottom: 18 }}>
          <span className="brand-mark">筑</span>
          <span className="brand-text">
            <strong>筑序</strong>
            <span>ZHUXU · PM</span>
          </span>
        </div>
        <h1 style={{ fontSize: 18, fontWeight: 650, marginBottom: 6 }}>登录</h1>
        <p className="tiny dim" style={{ marginBottom: 16 }}>滨江智慧园区综合管理平台建设</p>
        <form action={login} className="stack" style={{ display: "grid", gap: 10 }}>
          <input type="hidden" name="next" value={sp.next ?? "/dashboard"} />
          <label className="field">
            <span className="field-label">邮箱</span>
            <input className="input" name="email" type="email" autoComplete="username" defaultValue="zhou.wei@zhuxu.cn" required />
          </label>
          <label className="field">
            <span className="field-label">密码</span>
            <input className="input" name="password" type="password" autoComplete="current-password" defaultValue="zhuxu@2026" required />
          </label>
          {sp.error ? <div className="state-error"><svg width="14" height="14" viewBox="0 0 24 24"><path d="M12 8v5m0 4h.01" stroke="currentColor" strokeWidth="2" fill="none" /></svg><span>{sp.error}</span></div> : null}
          <button className="btn btn-primary" type="submit" style={{ justifyContent: "center" }}>登录</button>
          <div className="tiny dim" style={{ textAlign: "center" }}>演示账号 zhou.wei@zhuxu.cn / zhuxu@2026</div>
        </form>
      </div>
    </main>
  );
}
