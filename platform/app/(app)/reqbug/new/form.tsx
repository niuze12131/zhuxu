"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { createReqbug, type ReqbugCreateState } from "./actions";

export function ReqbugForm({ members, defaultKind }: { members: { id: number; name: string }[]; defaultKind: "requirement" | "bug" }) {
  const [state, action, pending] = useActionState<ReqbugCreateState, FormData>(createReqbug, {});
  const [kind, setKind] = useState<"requirement" | "bug">(defaultKind);

  return (
    <form action={action} className="set-form">
      <input type="hidden" name="kind" value={kind} />
      <div className="field">
        <span className="field-label">类型</span>
        <div style={{ display: "flex", gap: 8 }}>
          {([["requirement", "需求"], ["bug", "缺陷"]] as const).map(([v, label]) => (
            <button
              key={v}
              type="button"
              className={`btn btn-sm ${kind === v ? "btn-primary" : "btn-ghost"}`}
              onClick={() => setKind(v)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <label className="field">
        <span className="field-label">标题<span className="req">*</span></span>
        <input className="input" name="title" placeholder={kind === "requirement" ? "例如：支持按区域筛选能耗报表" : "例如：导出按钮在小屏下被遮挡"} required />
      </label>
      <div className="set-grid">
        <label className="field">
          <span className="field-label">模块</span>
          <input className="input" name="module" placeholder="例如：报表中心" required />
        </label>
        <label className="field">
          <span className="field-label">来源</span>
          <input className="input" name="source" placeholder="客户 / 内部测试 / 运维" defaultValue="客户反馈" required />
        </label>
        {kind === "requirement" ? (
          <label className="field">
            <span className="field-label">优先级</span>
            <select className="select" name="priority" defaultValue="mid">
              <option value="high">高</option>
              <option value="mid">中</option>
              <option value="low">低</option>
            </select>
          </label>
        ) : (
          <label className="field">
            <span className="field-label">严重度</span>
            <select className="select" name="severity" defaultValue="mid">
              <option value="critical">严重</option>
              <option value="high">高</option>
              <option value="mid">中</option>
              <option value="low">低</option>
            </select>
          </label>
        )}
        <label className="field">
          <span className="field-label">负责人</span>
          <select className="select" name="ownerId" defaultValue={members[0]?.id ?? 0}>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">期望日期（可选）</span>
          <input className="input" type="date" name="expectAt" />
        </label>
      </div>
      <label className="field">
        <span className="field-label">描述（可选）</span>
        <textarea className="input" name="description" rows={3} placeholder="场景、复现步骤、验收口径" />
      </label>
      {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
      <div className="set-actions">
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "登记中…" : "登记"}</button>
        <Link className="btn btn-ghost btn-sm" href="/reqbug">取消</Link>
      </div>
    </form>
  );
}
