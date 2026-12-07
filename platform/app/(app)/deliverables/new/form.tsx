"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createDeliverable, type DeliverableCreateState } from "./actions";

export function DeliverableForm({ defaultDate, wps, members }: { defaultDate: string; wps: { id: number; label: string }[]; members: { id: number; name: string }[] }) {
  const [state, action, pending] = useActionState<DeliverableCreateState, FormData>(createDeliverable, {});

  return (
    <form action={action} className="set-form">
      <label className="field">
        <span className="field-label">交付物名称<span className="req">*</span></span>
        <input className="input" name="title" placeholder="例如：数据迁移方案说明书" required />
      </label>
      <div className="set-grid">
        <label className="field">
          <span className="field-label">类型</span>
          <select className="select" name="kind" defaultValue="document">
            <option value="document">文档</option>
            <option value="hardware">硬件 / 设备</option>
            <option value="acceptance">竣工验收</option>
          </select>
        </label>
        <label className="field">
          <span className="field-label">关联工作包<span className="req">*</span></span>
          <select className="select" name="workPackageId" defaultValue={wps[0]?.id ?? 0} required>
            {wps.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">负责人<span className="req">*</span></span>
          <select className="select" name="ownerId" defaultValue={members[0]?.id ?? 0}>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">计划交付日期<span className="req">*</span></span>
          <input className="input" type="date" name="plannedDate" defaultValue={defaultDate} required />
        </label>
      </div>
      {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
      <div className="set-actions">
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "创建中…" : "创建交付物"}</button>
        <Link className="btn btn-ghost btn-sm" href="/deliverables">取消</Link>
      </div>
      <p className="tiny dim">负责人提交后由项目经理录入验收结论；通过后写入项目质保起止。</p>
    </form>
  );
}
