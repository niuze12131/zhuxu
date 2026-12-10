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

      <aside className="auth2-xmas" aria-hidden>
        <img className="xa xa-garland" src="/christmas/hq/garland.svg" alt="" />
        <img className="xa xa-santa" src="/christmas/hq/santa.svg" alt="" />
        <img className="xa xa-snowman" src="/christmas/hq/snowman.svg" alt="" />
        <img className="xa xa-candy1" src="/christmas/hq/candy.svg" alt="" />
        <img className="xa xa-candy2" src="/christmas/hq/candy.svg" alt="" />
        <img className="xa xa-holly2" src="/christmas/hq/holly.svg" alt="" />
        <img className="xa xa-wreath" src="/christmas/hq/wreath.svg" alt="" />
        <img className="xa xa-stockings" src="/christmas/hq/stockings.svg" alt="" />
        <span className="xa-hang xa-hang1"><i /><img src="/christmas/hq/ornament-red.svg" alt="" /></span>
        <span className="xa-hang xa-hang2"><i /><img src="/christmas/hq/ornament-green.svg" alt="" /></span>
        <span className="xa-hang xa-hang3"><i /><img src="/christmas/hq/ornament-red.svg" alt="" /></span>
        <img className="xa xa-gifts" src="/christmas/hq/gifts.svg" alt="" />
        <img className="xa xa-bells" src="/christmas/hq/bells.svg" alt="" />
        <img className="xa xa-tree" src="/christmas/hq/tree.svg" alt="" />
        <img className="xa xa-snow1" src="/christmas/hq/snow6.svg" alt="" />
        <img className="xa xa-snow2" src="/christmas/hq/snow6.svg" alt="" />
        <div className="xa-copy">
          <span className="xa-kicker">MERRY CHRISTMAS</span>
          <h2>愿每一次交付<br />都赶上最好的时刻</h2>
          <p>筑序 · 项目管理</p>
        </div>
      </aside>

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
