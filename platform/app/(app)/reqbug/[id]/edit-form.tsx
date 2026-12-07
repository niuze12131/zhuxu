"use client";

import { useActionState } from "react";
import { reopenReqbug, updateReqbug, type ReqbugEditState } from "./actions";

export function ReqbugEditForm({
  rec,
  members,
  closed,
}: {
  rec: {
    id: number;
    kind: string;
    title: string;
    module: string;
    source: string;
    level: string;
    ownerId: number;
    expectAt: string;
    version: string;
    description: string;
  };
  members: { id: number; name: string }[];
  closed: boolean;
}) {
  const [state, action, pending] = useActionState<ReqbugEditState, FormData>(updateReqbug, {});
  const [reopenState, reopenAction, reopenPending] = useActionState<ReqbugEditState, FormData>(reopenReqbug, {});
  const isReq = rec.kind === "requirement";

  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title">{isReq ? "需求信息" : "缺陷信息"}</div>
        <div className="right"><span className="tiny dim">{closed ? "已关闭（可重开）" : "可编辑"}</span></div>
      </div>
      <div className="card-body">
        <form action={action} className="set-form">
          <input type="hidden" name="id" value={rec.id} />
          <label className="field">
            <span className="field-label">标题</span>
            <input className="input" name="title" defaultValue={rec.title} required />
          </label>
          <div className="set-grid">
            <label className="field">
              <span className="field-label">模块</span>
              <input className="input" name="module" defaultValue={rec.module} required />
            </label>
            <label className="field">
              <span className="field-label">来源</span>
              <input className="input" name="source" defaultValue={rec.source} required />
            </label>
            <label className="field">
              <span className="field-label">{isReq ? "优先级" : "严重度"}</span>
              <select className="select" name="level" defaultValue={rec.level || (isReq ? "mid" : "mid")}>
                <option value="critical">严重</option>
                <option value="high">高</option>
                <option value="mid">中</option>
                <option value="low">低</option>
              </select>
            </label>
            <label className="field">
              <span className="field-label">负责人</span>
              <select className="select" name="ownerId" defaultValue={rec.ownerId}>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field-label">期望日期</span>
              <input className="input" type="date" name="expectAt" defaultValue={rec.expectAt} />
            </label>
            <label className="field">
              <span className="field-label">计划版本</span>
              <input className="input" name="version" defaultValue={rec.version} placeholder="V1.2" />
            </label>
          </div>
          <label className="field">
            <span className="field-label">描述</span>
            <textarea className="input" name="description" rows={3} defaultValue={rec.description} />
          </label>
          {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
          <div className="set-actions">
            <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "保存中…" : "保存"}</button>
          </div>
        </form>

        {closed ? (
          <form action={reopenAction} style={{ marginTop: 10 }}>
            <input type="hidden" name="id" value={rec.id} />
            <button className="btn btn-ghost btn-sm" type="submit" disabled={reopenPending}>重开这条记录</button>
            {reopenState.error ? <span className="tiny" style={{ color: "var(--red)", marginLeft: 8 }}>{reopenState.error}</span> : null}
          </form>
        ) : null}
      </div>
    </div>
  );
}
