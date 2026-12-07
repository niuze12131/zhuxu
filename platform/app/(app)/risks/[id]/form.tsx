"use client";

import { useActionState } from "react";
import { updateRisk, type RiskEditState } from "./actions";

export function RiskEditForm({
  risk,
  statuses,
}: {
  risk: {
    id: number;
    subject: string;
    category: string;
    level: string;
    status: string;
    probability: number | null;
    impact: number | null;
    response: string;
    dueDate: string;
  };
  statuses: { key: string; label: string }[];
}) {
  const [state, action, pending] = useActionState<RiskEditState, FormData>(updateRisk, {});

  return (
    <form action={action} className="set-form">
      <input type="hidden" name="riskId" value={risk.id} />
      <label className="field">
        <span className="field-label">风险 / 问题描述</span>
        <input className="input" name="subject" defaultValue={risk.subject} required />
      </label>
      <div className="set-grid">
        <label className="field">
          <span className="field-label">类别</span>
          <select className="select" name="category" defaultValue={risk.category}>
            <option value="risk">风险</option>
            <option value="issue">问题</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">等级</span>
          <select className="select" name="level" defaultValue={risk.level}>
            <option value="severe">严重</option>
            <option value="high">高</option>
            <option value="mid">中</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">状态</span>
          <select className="select" name="status" defaultValue={risk.status}>
            {statuses.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">应对截止</span>
          <input className="input" type="date" name="dueDate" defaultValue={risk.dueDate} />
        </label>
        <label className="field">
          <span className="field-label">可能性（1-5，问题可空）</span>
          <input className="input" name="probability" type="number" min={0} max={5} defaultValue={risk.probability ?? ""} />
        </label>
        <label className="field">
          <span className="field-label">影响（1-5，问题可空）</span>
          <input className="input" name="impact" type="number" min={0} max={5} defaultValue={risk.impact ?? ""} />
        </label>
      </div>
      <label className="field">
        <span className="field-label">应对措施</span>
        <textarea className="input" name="response" rows={3} defaultValue={risk.response} />
      </label>
      {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
      <div className="set-actions">
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "保存中…" : "保存风险"}</button>
      </div>
    </form>
  );
}
