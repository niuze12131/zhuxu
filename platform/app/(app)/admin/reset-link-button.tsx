"use client";

import { useActionState } from "react";
import { createResetLink, type ResetLinkState } from "./settings-actions";

export function ResetLinkButton({ userId, name }: { userId: number; name: string }) {
  const [state, action, pending] = useActionState<ResetLinkState, FormData>(createResetLink, {});

  return (
    <span style={{ display: "inline-flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
      <form action={action}>
        <input type="hidden" name="userId" value={userId} />
        <button className="btn btn-ghost btn-sm" type="submit" disabled={pending}>
          {pending ? "生成中…" : "重置链接"}
        </button>
      </form>
      {state.error ? <span className="tiny" style={{ color: "var(--red)" }}>{state.error}</span> : null}
      {state.link ? (
        <div className="card" style={{ width: 360, borderColor: "var(--brand)", marginTop: 4 }}>
          <div className="card-head">
            <div className="card-title" style={{ fontSize: 12 }}>重置链接已生成</div>
            <div className="right"><span className="tiny dim">30 分钟有效</span></div>
          </div>
          <div className="card-body" style={{ padding: 10 }}>
            <input className="input mono" readOnly value={state.link} aria-label={`${name} 的重置链接`} />
            <p className="tiny dim" style={{ marginTop: 6 }}>复制这段路径拼到域名后发给 {state.email}。</p>
          </div>
        </div>
      ) : null}
    </span>
  );
}
