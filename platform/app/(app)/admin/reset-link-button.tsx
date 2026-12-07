"use client";

import { useActionState, useEffect, useState } from "react";
import { createResetLink, type ResetLinkState } from "./settings-actions";

export function ResetLinkButton({ userId, name }: { userId: number; name: string }) {
  const [state, action, pending] = useActionState<ResetLinkState, FormData>(createResetLink, {});
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  return (
    <span style={{ display: "inline-flex", flexDirection: "column", gap: 6, alignItems: "flex-start" }}>
      <form action={action}>
        <input type="hidden" name="userId" value={userId} />
        <button className="btn btn-ghost btn-sm" type="submit" disabled={pending || !ready} title={ready ? undefined : "页面加载中…"}>
          {pending ? "生成中…" : "重置链接"}
        </button>
      </form>
      {state.error ? <span className="tiny" style={{ color: "var(--red)" }}>{state.error}</span> : null}
      {state.link ? (
        <div className="reset-link-card" style={{ width: 360 }}>
          <div className="reset-link-head">
            <div className="reset-link-title">重置链接已生成</div>
            <div className="right"><span className="tiny dim">30 分钟有效</span></div>
          </div>
          <div className="reset-link-body">
            <input className="input mono" readOnly value={state.link} aria-label={`${name} 的重置链接`} />
            <p className="tiny dim" style={{ marginTop: 6 }}>复制这段路径拼到域名后发给 {state.email}。</p>
          </div>
        </div>
      ) : null}
    </span>
  );
}
