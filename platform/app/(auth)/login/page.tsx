import { AuthShell } from "@/components/auth-shell";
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
    <AuthShell
      title="登录"
      subtitle="使用用户名或工作邮箱登录项目管理平台"
      footer={<span>没有账号？<a href="/register">注册</a></span>}
    >
      {notice ? <div className="auth2-notice">{notice}</div> : null}
      <LoginForm next={sp.next ?? "/dashboard"} error={sp.error} defaultEmail={sp.email} />
    </AuthShell>
  );
}
