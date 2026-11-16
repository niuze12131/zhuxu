"use client";

import { useActionState } from "react";
import { decideReqbug, type DecideState } from "./actions";

export function ReqbugCloseForm({ id, kind }: { id: number; kind: string }) {
  const [state, action, pending] = useActionState<DecideState, FormData>(decideReqbug, {});
  const isReq = kind === "requirement";
  return (
    <div className="card">
      <div className="card-head"><div className="card-title">{isReq ? "关闭需求" : "关闭缺陷"}</div></div>
      <div className="card-body">
        <form action={action} style={{ display: "grid", gap: 10 }}>
          <input type="hidden" name="id" value={id} />
          <label className="field">
            <span className="field-label">结论<span className="req">*</span></span>
            <select className="select" name="decision">
              {isReq ? (
                <>
                  <option value="released">已上线</option>
                  <option value="rejected">已拒绝</option>
                </>
              ) : (
                <>
                  <option value="closed">已关闭</option>
                  <option value="wont_fix">不予修复</option>
                </>
              )}
            </select>
          </label>
          <label className="field">
            <span className="field-label">版本<span className="req">*</span></span>
            <input className="input" name="version" defaultValue="V1.2" />
          </label>
          <label className="field">
            <span className="field-label">说明 / 理由<span className="req">*</span></span>
            <textarea className="input" name="reason" rows={3} placeholder={isReq ? "如：已随 V1.2 上线并通过验收" : "如：已修复并回归通过；不予修复需写明原因"} />
          </label>
          {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
          {state.ok ? <div className="tiny" style={{ color: "var(--brand)" }}>已保存</div> : null}
          <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "提交中…" : "确认"}</button>
        </form>
      </div>
    </div>
  );
}
