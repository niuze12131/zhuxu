"use client";

import { useActionState } from "react";
import { deleteDeliverable, updateDeliverable, voidDeliverable, type DeliverableEditState } from "./actions";

export function DeliverableEditForm({
  d,
  members,
  wps,
  editable,
  accepted,
}: {
  d: { id: number; title: string; kind: string; plannedDate: string; ownerId: number; workPackageId: number };
  members: { id: number; name: string }[];
  wps: { id: number; code: string; subject: string }[];
  editable: boolean;
  accepted: boolean;
}) {
  const [state, action, pending] = useActionState<DeliverableEditState, FormData>(updateDeliverable, {});

  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title">交付物信息</div>
        <div className="right"><span className="tiny dim">{accepted ? "已验收（可作废）" : editable ? "可编辑" : "只读"}</span></div>
      </div>
      <div className="card-body">
        {editable && !accepted ? (
          <form action={action} className="set-form">
            <input type="hidden" name="id" value={d.id} />
            <label className="field">
              <span className="field-label">名称</span>
              <input className="input" name="title" defaultValue={d.title} required />
            </label>
            <div className="set-grid">
              <label className="field">
                <span className="field-label">类型</span>
                <select className="select" name="kind" defaultValue={d.kind}>
                  <option value="document">文档</option>
                  <option value="hardware">硬件</option>
                  <option value="acceptance">验收资料</option>
                  <option value="other">其他</option>
                </select>
              </label>
              <label className="field">
                <span className="field-label">计划交付日期</span>
                <input className="input" type="date" name="plannedDate" defaultValue={d.plannedDate} required />
              </label>
              <label className="field">
                <span className="field-label">负责人</span>
                <select className="select" name="ownerId" defaultValue={d.ownerId}>
                  {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                </select>
              </label>
              <label className="field">
                <span className="field-label">关联工作包</span>
                <select className="select" name="workPackageId" defaultValue={d.workPackageId}>
                  {wps.map((w) => <option key={w.id} value={w.id}>{w.code} {w.subject}</option>)}
                </select>
              </label>
            </div>
            {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
            <div className="set-actions">
              <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "保存中…" : "保存交付物"}</button>
            </div>
          </form>
        ) : null}

        {accepted ? (
          <form action={voidDeliverable}>
            <input type="hidden" name="id" value={d.id} />
            <button className="btn btn-ghost btn-sm" type="submit">作废验收，重新走流程</button>
            <p className="tiny dim" style={{ marginTop: 6 }}>作废后状态回到「待提交」，已写入的项目质保期不会回滚。</p>
          </form>
        ) : null}

        {editable ? (
          <form action={deleteDeliverable} style={{ marginTop: 10 }}>
            <input type="hidden" name="id" value={d.id} />
            <button className="btn btn-ghost btn-sm" type="submit" style={{ color: "var(--red)" }}>删除交付物</button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
