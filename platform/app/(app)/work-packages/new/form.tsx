"use client";

import Link from "next/link";

import { useActionState } from "react";
import { ChoiceChips, statusDot } from "@/components/choice-chips";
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

  const typeOptions = types.map((t) => ({ value: t.code, label: t.name }));
  const statusOptions = statuses.map((s) => ({ value: s.code, label: s.name, dot: statusDot(s.code) }));

  return (
    <form action={action} className="set-form">
      <section className="fs-sec">
        <div className="fs-sec-head">
          <h2>工作包</h2>
          <span className="fs-sec-note">先写清楚要做什么</span>
        </div>
        <div className="set-grid">
          <label className="field fs-span2">
            <span className="field-label">标题<span className="req">*</span></span>
            <input className="input" name="subject" placeholder="例如：接口联调与环境准备" required autoFocus />
          </label>
          <label className="field fs-span2">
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
            <span className="field-hint">挂在阶段或任务下；父级会在子项全部完成后自动完成，新增未完成子项会自动重开父级。</span>
          </label>
          <div className="field fs-span2">
            <span className="field-label">类型</span>
            <ChoiceChips name="typeCode" ariaLabel="类型" options={typeOptions} defaultValue="task" />
          </div>
        </div>
      </section>

      <section className="fs-sec">
        <div className="fs-sec-head">
          <h2>计划与指派</h2>
          <span className="fs-sec-note">日期已按默认工期带入，可修改</span>
        </div>
        <div className="set-grid">
          <label className="field">
            <span className="field-label">开始日期<span className="req">*</span></span>
            <input className="input" type="date" name="startDate" defaultValue={defaultStart} required />
          </label>
          <label className="field">
            <span className="field-label">截止日期<span className="req">*</span></span>
            <input className="input" type="date" name="dueDate" defaultValue={defaultDue} required />
          </label>
          <label className="field">
            <span className="field-label">负责人</span>
            <select className="select" name="assigneeId" defaultValue="0">
              <option value="0">未指派</option>
              {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field-label">优先级</span>
            <select className="select" name="priorityCode" defaultValue="mid">
              {priorities.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field-label">预估工时（小时）</span>
            <input className="input" name="estimatedHours" type="number" min={0} max={9999} placeholder="可空" />
          </label>
          <div className="field">
            <span className="field-label">状态</span>
            <ChoiceChips name="statusCode" ariaLabel="状态" options={statusOptions} defaultValue="not_started" />
          </div>
        </div>
      </section>

      <section className="fs-sec">
        <div className="fs-sec-head">
          <h2>备注</h2>
          <span className="fs-sec-note">可选 · 创建后也可以继续补充进展</span>
        </div>
        <div className="field">
          <textarea className="input" name="note" rows={4} placeholder="例如：接口已联调通过，等待甲方确认验收时间" aria-label="备注（进展，可选）" />
        </div>
      </section>

      {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}

      <div className="set-actions">
        <span className="tiny dim">创建后跳转到详情页，可继续改状态、完成度与依赖。</span>
        <Link className="btn btn-ghost" href="/work-packages">取消</Link>
        <button className="btn btn-primary" type="submit" disabled={pending}>{pending ? "创建中…" : "创建工作包"}</button>
      </div>
    </form>
  );
}
