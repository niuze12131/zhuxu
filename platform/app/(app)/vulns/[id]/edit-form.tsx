"use client";

import { useActionState } from "react";
import { acceptVuln, updateVuln, type VulnEditState } from "./actions";

export function VulnEditForm({
  vuln,
  members,
  closed,
}: {
  vuln: {
    id: number;
    title: string;
    source: string;
    asset: string;
    type: string;
    level: string;
    cvss: string;
    ownerId: number;
    dueAt: string;
    plan: string;
    description: string;
  };
  members: { id: number; name: string }[];
  closed: boolean;
}) {
  const [state, action, pending] = useActionState<VulnEditState, FormData>(updateVuln, {});
  const [acceptState, acceptAction, acceptPending] = useActionState<VulnEditState, FormData>(acceptVuln, {});

  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title">漏洞信息</div>
        <div className="right"><span className="tiny dim">{closed ? "已关闭" : "可编辑"}</span></div>
      </div>
      <div className="card-body">
        <form action={action} className="set-form">
          <input type="hidden" name="id" value={vuln.id} />
          <label className="field">
            <span className="field-label">标题</span>
            <input className="input" name="title" defaultValue={vuln.title} required />
          </label>
          <div className="set-grid">
            <label className="field">
              <span className="field-label">来源</span>
              <input className="input" name="source" defaultValue={vuln.source} required />
            </label>
            <label className="field">
              <span className="field-label">资产 / 系统</span>
              <input className="input" name="asset" defaultValue={vuln.asset} required />
            </label>
            <label className="field">
              <span className="field-label">类型</span>
              <input className="input" name="type" defaultValue={vuln.type} required />
            </label>
            <label className="field">
              <span className="field-label">等级</span>
              <select className="select" name="level" defaultValue={vuln.level}>
                <option value="critical">严重</option>
                <option value="high">高</option>
                <option value="mid">中</option>
                <option value="low">低</option>
              </select>
            </label>
            <label className="field">
              <span className="field-label">CVSS（可空）</span>
              <input className="input" name="cvss" type="number" step="0.1" min={0} max={10} defaultValue={vuln.cvss} />
            </label>
            <label className="field">
              <span className="field-label">负责人</span>
              <select className="select" name="ownerId" defaultValue={vuln.ownerId}>
                {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field-label">整改期限</span>
              <input className="input" type="date" name="dueAt" defaultValue={vuln.dueAt} required />
            </label>
          </div>
          <label className="field">
            <span className="field-label">整改方案</span>
            <textarea className="input" name="plan" rows={2} defaultValue={vuln.plan} />
          </label>
          <label className="field">
            <span className="field-label">漏洞描述</span>
            <textarea className="input" name="description" rows={3} defaultValue={vuln.description} />
          </label>
          {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
          <div className="set-actions">
            <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "保存中…" : "保存漏洞"}</button>
          </div>
        </form>

        {!closed ? (
          <form action={acceptAction} style={{ marginTop: 12, display: "grid", gap: 6 }}>
            <input type="hidden" name="id" value={vuln.id} />
            <label className="field">
              <span className="field-label">风险接受理由（填了才能提交）</span>
              <input className="input" name="reason" placeholder="例如：业务已下线，修复成本高于风险" />
            </label>
            {acceptState.error ? <div className="state-error"><span>{acceptState.error}</span></div> : null}
            <button className="btn btn-ghost btn-sm" type="submit" disabled={acceptPending}>标记风险接受</button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
