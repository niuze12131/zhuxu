"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { acceptInvite, type InviteState } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button className="auth2-submit" type="submit" disabled={pending}>
      {pending ? "创建中…" : "设置密码并加入"}
    </button>
  );
}

export function InviteForm({ token, email }: { token: string; email: string }) {
  const [state, action] = useActionState<InviteState, FormData>(acceptInvite, {});

  return (
    <form action={action} className="auth2-form-body">
      <input type="hidden" name="token" value={token} />
      <label className="auth2-field">
        <span className="auth2-label">邮箱</span>
        <input className="auth2-input" value={email} readOnly />
      </label>
      <label className="auth2-field">
        <span className="auth2-label">姓名</span>
        <input className="auth2-input" name="name" placeholder="真实姓名" required />
      </label>
      <label className="auth2-field">
        <span className="auth2-label">设置密码</span>
        <input className="auth2-input" name="password" type="password" autoComplete="new-password" placeholder="至少 10 位，含字母与数字" required />
      </label>
      <label className="auth2-field">
        <span className="auth2-label">确认密码</span>
        <input className="auth2-input" name="confirm" type="password" autoComplete="new-password" placeholder="再输一次" required />
      </label>

      {state.error ? <div className="auth2-error" role="alert"><span aria-hidden>!</span>{state.error}</div> : null}

      <Submit />
    </form>
  );
}
