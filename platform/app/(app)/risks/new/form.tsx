"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createRisk, type RiskCreateState } from "./actions";

export function RiskForm() {
  const [state, action, pending] = useActionState<RiskCreateState, FormData>(createRisk, {});

  return (
    <form action={action} className="set-form">
      <label className="field">
        <span className="field-label">风险描述<span className="req">*</span></span>
        <input className="input" name="subject" placeholder="例如：供应商硬件交付延迟" required />
      </label>
      <div className="set-grid">
        <label className="field">
          <span className="field-label">类别</span>
          <select className="select" name="category" defaultValue="tech">
            <option value="tech">技术</option>
            <option value="schedule">进度</option>
            <option value="supplier">供应商</option>
            <option value="acceptance">验收</option>
            <option value="other">其他</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">等级</span>
          <select className="select" name="level" defaultValue="mid">
            <option value="high">高</option>
            <option value="mid">中</option>
            <option value="low">低</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">可能性（1-5）</span>
          <input className="input" name="probability" type="number" min={1} max={5} defaultValue={3} />
        </label>
        <label className="field">
          <span className="field-label">影响（1-5）</span>
          <input className="input" name="impact" type="number" min={1} max={5} defaultValue={3} />
        </label>
        <label className="field">
          <span className="field-label">应对措施（可选）</span>
          <input className="input" name="response" placeholder="例如：提前锁定备选供应商" />
        </label>
        <label className="field">
          <span className="field-label">关注截止（可选）</span>
          <input className="input" type="date" name="dueDate" />
        </label>
      </div>
      {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
      <div className="set-actions">
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "登记中…" : "登记风险"}</button>
        <Link className="btn btn-ghost btn-sm" href="/risks">取消</Link>
      </div>
    </form>
  );
}
