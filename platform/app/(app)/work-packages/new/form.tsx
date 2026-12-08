"use client";

import Link from "next/link";

import { useActionState } from "react";
import { createWorkPackage, type CreateWpState } from "./actions";

export function NewWpForm({
  types,
  statuses,
  priorities,
  members,
  parent,
  parentOptions,
  defaultParentId,
  defaultStart,
  defaultDue,
}: {
  types: { code: string; name: string }[];
  statuses: { code: string; name: string }[];
  priorities: { code: string; name: string }[];
  members: { id: number; name: string }[];
  parent: { id: number; code: string; subject: string } | null;
  parentOptions: { id: number; code: string; subject: string; type: { name: string } }[];
  defaultParentId: number;
  defaultStart: string;
  defaultDue: string;
}) {
  const [state, action, pending] = useActionState<CreateWpState, FormData>(createWorkPackage, {});

  return (
    <form action={action} className="set-form">
      <label className="field">
        <span className="field-label">父工作包（可选）</span>
        <select className="select" name="parentId" defaultValue={String(defaultParentId)}>
          <option value="0">无（顶层工作包）</option>
          {parent && !parentOptions.some((p) => p.id === parent.id) ? (
            <option value={parent.id}>{parent.code} {parent.subject}（当前）</option>
          ) : null}
          {parentOptions.map((p) => (
            <option key={p.id} value={p.id}>[{p.type.name}] {p.code} {p.subject}</option>
          ))}
        </select>
        <span className="field-hint">可挂在阶段或任务下；父级在子级全部完成后自动完成，新增未完成子级会自动重开父级。</span>
      </label>
      <label className="field">
        <span className="field-label">标题<span className="req">*</span></span>
        <input className="input" name="subject" placeholder="例如：接口联调与环境准备" required />
      </label>

      <div className="set-grid">
        <label className="field">
          <span className="field-label">类型</span>
          <select className="select" name="typeCode" defaultValue="task">
            {types.map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">状态</span>
          <select className="select" name="statusCode" defaultValue="not_started">
            {statuses.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">优先级</span>
          <select className="select" name="priorityCode" defaultValue="mid">
            {priorities.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">负责人</span>
          <select className="select" name="assigneeId" defaultValue="0">
            <option value="0">未指派</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>
        <label className="field">
          <span className="field-label">开始日期<span className="req">*</span></span>
          <input className="input" type="date" name="startDate" defaultValue={defaultStart} required />
        </label>
        <label className="field">
          <span className="field-label">截止日期<span className="req">*</span></span>
          <input className="input" type="date" name="dueDate" defaultValue={defaultDue} required />
        </label>
        <label className="field">
          <span className="field-label">预估工时（小时）</span>
          <input className="input" name="estimatedHours" type="number" min={0} max={9999} placeholder="可空" />
        </label>
      </div>

      <label className="field">
        <span className="field-label">备注（进展，可选）</span>
        <textarea className="input" name="note" rows={4} placeholder="例如：接口已联调通过，等待甲方确认验收时间" />
      </label>

      {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}

      <div className="set-actions">
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "创建中…" : "创建"}</button>
        <Link className="btn btn-ghost btn-sm" href="/work-packages">取消</Link>
      </div>
      <p className="tiny dim">
        创建后跳转到详情页，可继续改状态、完成度与依赖。
        {parent ? `父工作包为「${parent.code} ${parent.subject}」，父级在子级全部完成后会自动完成。` : ""}
      </p>
    </form>
  );
}
