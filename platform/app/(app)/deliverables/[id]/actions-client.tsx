"use client";

import { useActionState } from "react";
import { acceptDeliverable, submitDeliverable, type ActionState } from "./actions";

export function DeliverableActions({ id, status, acceptedAt }: { id: number; status: string; acceptedAt: string | null }) {
  const [subState, submitAction, submitPending] = useActionState<ActionState, FormData>(submitDeliverable, {});
  const [accState, acceptAction, acceptPending] = useActionState<ActionState, FormData>(acceptDeliverable, {});

  return (
    <div className="card">
      <div className="card-head"><div className="card-title">操作</div></div>
      <div className="card-body" style={{ display: "grid", gap: 14 }}>
        {status === "pending" || status === "rejected" ? (
          <form action={submitAction}>
            <input type="hidden" name="id" value={id} />
            <button className="btn btn-primary btn-sm" type="submit" disabled={submitPending}>
              {submitPending ? "提交中…" : "提交验收"}
            </button>
            {subState.error ? <div className="state-error" style={{ marginTop: 8 }}><span>{subState.error}</span></div> : null}
            {subState.ok ? <div className="tiny" style={{ color: "var(--brand)", marginTop: 6 }}>已提交，等待验收</div> : null}
          </form>
        ) : null}

        {status === "submitted" ? (
          <form action={acceptAction} style={{ display: "grid", gap: 8 }}>
            <input type="hidden" name="id" value={id} />
            <label className="field">
              <span className="field-label">验收结论<span className="req">*</span></span>
              <select className="select" name="result" defaultValue="pass">
                <option value="pass">通过</option>
                <option value="conditional">有条件通过</option>
                <option value="fail">不通过</option>
              </select>
            </label>
            <label className="field">
              <span className="field-label">甲方签字人</span>
              <input className="input" name="signerName" defaultValue="王珂" />
            </label>
            <label className="field">
              <span className="field-label">遗留问题 / 说明</span>
              <textarea className="input" name="issues" rows={2} placeholder="不通过或条件通过时必填" />
            </label>
            <button className="btn btn-primary btn-sm" type="submit" disabled={acceptPending}>
              {acceptPending ? "提交中…" : "录入验收结果"}
            </button>
            {accState.error ? <div className="state-error"><span>{accState.error}</span></div> : null}
            {accState.ok ? <div className="tiny" style={{ color: "var(--brand)" }}>已录入验收结果</div> : null}
          </form>
        ) : null}

        {status === "accepted" ? (
          <div className="sm" style={{ color: "var(--text-2)" }}>已于 {acceptedAt} 验收通过，质保期已写入项目。</div>
        ) : null}
      </div>
    </div>
  );
}
