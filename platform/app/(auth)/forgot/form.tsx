"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { requestReset, type ForgotState } from "./actions";

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button className="auth2-submit" type="submit" disabled={pending}>
      {pending ? "提交中…" : "生成重置链接"}
    </button>
  );
}

export function ForgotForm() {
  const [state, action] = useActionState<ForgotState, FormData>(requestReset, {});

  return (
    <form action={action} className="auth2-form-body">
      <label className="auth2-field">
        <span className="auth2-label">工作邮箱</span>
        <input className="auth2-input" name="email" type="email" placeholder="name@company.com" required />
      </label>

      {state.error ? <div className="auth2-error" role="alert"><span aria-hidden>!</span>{state.error}</div> : null}
      {state.ok ? <div className="auth2-notice">{state.message}</div> : null}

      <Submit />
      <p className="tiny dim">
        出于安全考虑，无论邮箱是否已开通都会给出相同提示。没有邮件通道时，请让管理员在「平台设置 → 成员与权限」生成重置链接。
      </p>
    </form>
  );
}
