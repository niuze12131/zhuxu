"use client";

import { useActionState } from "react";
import { closeVuln, type CloseState } from "./actions";

export function VulnCloseForm({ id }: { id: number }) {
  const [state, action, pending] = useActionState<CloseState, FormData>(closeVuln, {});
  return (
    <div className="card">
      <div className="card-head"><div className="card-title">关闭漏洞</div></div>
      <div className="card-body">
        <form action={action} style={{ display: "grid", gap: 10 }}>
          <input type="hidden" name="id" value={id} />
          <label className="field">
            <span className="field-label">复测结论<span className="req">*</span></span>
            <textarea className="input" name="retestResult" rows={3} placeholder="如：已复测，注入点已参数化，复测通过" />
          </label>
          {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
          {state.ok ? <div className="tiny" style={{ color: "var(--brand)" }}>已关闭</div> : null}
          <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "提交中…" : "确认关闭"}</button>
          <span className="tiny dim">关闭后写审计日志，并从未关闭计数中移除。</span>
        </form>
      </div>
    </div>
  );
}
