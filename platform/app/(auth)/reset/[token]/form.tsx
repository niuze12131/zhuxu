"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { acceptReset, type ResetState } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button className="auth2-submit" type="submit" disabled={pending}>
      {pending ? "保存中…" : "保存新密码"}
    </button>
  );
}

export function ResetForm({ token }: { token: string }) {
  const [state, action] = useActionState<ResetState, FormData>(acceptReset, {});

  return (
    <form action={action} className="auth2-form-body">
      <input type="hidden" name="token" value={token} />
      <label className="auth2-field">
        <span className="auth2-label">新密码</span>
        <input className="auth2-input" name="password" type="password" autoComplete="new-password" placeholder="至少 10 位，含字母与数字" required />
      </label>
      <label className="auth2-field">
        <span className="auth2-label">确认新密码</span>
        <input className="auth2-input" name="confirm" type="password" autoComplete="new-password" placeholder="再输一次" required />
      </label>

      {state.error ? <div className="auth2-error" role="alert"><span aria-hidden>!</span>{state.error}</div> : null}

      <Submit />
      <p className="tiny dim">保存后其他设备的登录会失效，需要用新密码重新登录。</p>
    </form>
  );
}
