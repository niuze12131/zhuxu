"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { register, type RegisterState } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button className="auth2-submit" type="submit" disabled={pending}>
      {pending ? "提交中…" : "提交注册申请"}
    </button>
  );
}

export function RegisterForm() {
  const [state, action] = useActionState<RegisterState, FormData>(register, {});

  return (
    <form action={action} className="auth2-form-body">
      <label className="auth2-field">
        <span className="auth2-label">姓名</span>
        <input className="auth2-input" name="name" placeholder="真实姓名" required />
      </label>
      <label className="auth2-field">
        <span className="auth2-label">工作邮箱</span>
        <input className="auth2-input" name="email" type="email" autoComplete="email" placeholder="name@company.com" required />
      </label>
      <label className="auth2-field">
        <span className="auth2-label">密码</span>
        <input className="auth2-input" name="password" type="password" autoComplete="new-password" placeholder="至少 10 位，含字母与数字" required />
      </label>
      <label className="auth2-field">
        <span className="auth2-label">确认密码</span>
        <input className="auth2-input" name="confirm" type="password" autoComplete="new-password" placeholder="再输一次" required />
      </label>

      {state.error ? <div className="auth2-error" role="alert"><span aria-hidden>!</span>{state.error}</div> : null}

      <Submit />
      <p className="tiny dim">注册后状态为「待开通」，管理员在「平台设置 → 成员与权限」启用后才能登录。</p>
    </form>
  );
}
