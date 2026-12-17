"use client";

import { useActionState, useEffect, useRef, useState, type CSSProperties } from "react";
import { updateWorkPackage, type UpdateState } from "./actions";

type Draft = {
  subject: string; status: string; priority: string;
  typeCode: string; parentId: string;
  assigneeId: string; startDate: string; dueDate: string; estimatedHours: string; progress: string; at: number;
};

const draftKey = (id: number) => `zx.draft.wp.${id}`;

export function WpEditor({
  wp,
  statuses,
  types,
  priorities,
  members,
  parents,
  parentLabel,
  editable,
  hasChildren,
}: {
  wp: {
    id: number;
    subject: string;
    statusCode: string;
    priorityCode: string;
    assigneeId: number;
    startDate: string;
    dueDate: string;
    estimatedHours: string;
    progress: number;
    typeCode: string;
    parentId: number;
    updatedAt: string;
  };
  statuses: { code: string; name: string }[];
  types: { code: string; name: string }[];
  priorities: { code: string; name: string }[];
  members: { id: number; name: string }[];
  parents: { id: number; code: string; subject: string }[];
  parentLabel: string;
  editable: boolean;
  hasChildren: boolean;
}) {
  const [state, action, pending] = useActionState<UpdateState, FormData>(updateWorkPackage, {});

  const initial: Omit<Draft, "at"> = {
    subject: wp.subject,
    status: wp.statusCode,
    priority: wp.priorityCode,
    typeCode: wp.typeCode,
    parentId: String(wp.parentId ?? 0),
    assigneeId: String(wp.assigneeId),
    startDate: wp.startDate,
    dueDate: wp.dueDate,
    estimatedHours: wp.estimatedHours,
    progress: String(wp.progress),
  };

  const [form, setForm] = useState(initial);
  const [draftAt, setDraftAt] = useState<number | null>(null);
  const restored = useRef(false);
  const set = <K extends keyof typeof form>(k: K, v: string) => setForm((f) => ({ ...f, [k]: v }));

  // 本地草稿恢复
  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    try {
      const raw = localStorage.getItem(draftKey(wp.id));
      if (!raw) return;
      const d = JSON.parse(raw) as Partial<Draft> & { at?: number };
      const at = typeof d.at === "number" ? d.at : null;
      // 旧版本草稿可能缺少后来新增的字段（如 typeCode/parentId）：以服务端初值兜底，避免受控下拉出现 undefined
      const merged: Omit<Draft, "at"> = { ...initial };
      for (const k of Object.keys(merged) as (keyof typeof merged)[]) {
        const v = (d as Record<string, unknown>)[k];
        if (typeof v === "string") merged[k] = v;
      }
      if (JSON.stringify(merged) !== JSON.stringify(initial)) {
        setForm(merged);
        setDraftAt(at);
      }
    } catch { /* 忽略 */ }
  }, [wp.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // 输入即存草稿
  useEffect(() => {
    if (!restored.current) return;
    if (JSON.stringify(form) === JSON.stringify(initial)) return;
    const t = setTimeout(() => {
      const at = Date.now();
      localStorage.setItem(draftKey(wp.id), JSON.stringify({ ...form, at }));
      setDraftAt(at);
    }, 400);
    return () => clearTimeout(t);
  }, [form]); // eslint-disable-line react-hooks/exhaustive-deps

  // 保存成功后清草稿并同步服务端值
  useEffect(() => {
    if (!state.ok) return;
    localStorage.removeItem(draftKey(wp.id));
    setDraftAt(null);
    setForm(initial);
  }, [wp.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const discard = () => {
    localStorage.removeItem(draftKey(wp.id));
    setDraftAt(null);
    setForm(initial);
  };

  if (!editable) {
    return (
      <div className="kv-grid">
        <div><span className="dim">标题</span>{wp.subject}</div>
        <div><span className="dim">状态</span>{statuses.find((s) => s.code === wp.statusCode)?.name}</div>
        <div><span className="dim">负责人</span>{members.find((m) => m.id === wp.assigneeId)?.name ?? "未指派"}</div>
        <div><span className="dim">优先级</span>{priorities.find((p) => p.code === wp.priorityCode)?.name ?? "—"}</div>
        <div><span className="dim">计划</span>{wp.startDate && wp.dueDate ? `${wp.startDate} → ${wp.dueDate}` : "未排期"}</div>
        <div><span className="dim">预估工时</span>{wp.estimatedHours || "—"}</div>
        <div><span className="dim">完成度</span>{wp.progress}%</div>
        <p className="tiny dim" style={{ gridColumn: "1 / -1" }}>当前角色只读；如需修改请联系项目经理或成员。</p>
      </div>
    );
  }

  return (
    <form action={action} className="set-form">
      <input type="hidden" name="id" value={wp.id} />
      <input type="hidden" name="baseVersionAt" value={wp.updatedAt} />
      <div className="set-grid">
        <label className="field" style={{ gridColumn: "1 / -1" }}>
          <span className="field-label">标题</span>
          <input className="input" name="subject" value={form.subject} onChange={(e) => set("subject", e.target.value)} required />
        </label>

        <label className="field">
          <span className="field-label">类型</span>
          <select className="select" name="typeCode" value={form.typeCode} onChange={(e) => set("typeCode", e.target.value)}>
            {types.map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}
          </select>
        </label>

        <label className="field">
          <span className="field-label">父级工作包</span>
          <select className="select" name="parentId" value={form.parentId} onChange={(e) => set("parentId", e.target.value)}>
            <option value="0">无（顶层）</option>
            {parents.map((p) => (
              <option key={p.id} value={p.id}>{p.code} {p.subject}</option>
            ))}
          </select>
          <span className="tiny dim">{parentLabel ? `当前父级：${parentLabel}（可调整）` : "当前为顶层；可选任意其它工作包作为父级"}</span>
        </label>

        <label className="field">
          <span className="field-label">状态</span>
          <select className="select" name="status" value={form.status} onChange={(e) => set("status", e.target.value)}>
            {statuses.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
          </select>
        </label>

        <label className="field">
          <span className="field-label">负责人</span>
          <select className="select" name="assigneeId" value={form.assigneeId} onChange={(e) => set("assigneeId", e.target.value)}>
            <option value="0">未指派</option>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
        </label>

        <label className="field">
          <span className="field-label">优先级</span>
          <select className="select" name="priorityCode" value={form.priority} onChange={(e) => set("priority", e.target.value)}>
            <option value="">—</option>
            {priorities.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
          </select>
        </label>

        <label className="field">
          <span className="field-label">开始</span>
          <input className="input" type="date" name="startDate" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} />
        </label>

        <label className="field">
          <span className="field-label">截止</span>
          <input className="input" type="date" name="dueDate" value={form.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
        </label>

        <label className="field">
          <span className="field-label">预估工时</span>
          <input className="input" name="estimatedHours" type="number" min={0} max={9999} value={form.estimatedHours} onChange={(e) => set("estimatedHours", e.target.value)} />
        </label>

        <div className="field progress-editor" style={{ gridColumn: "1 / -1" }}>
          <div className="progress-head">
            <div className="progress-title">
              <span className="progress-eyebrow">完成进度</span>
              <span className="progress-hint">
                {hasChildren
                  ? "父级进度由子项自动计算（取子项进度的平均值，全部完成即 100%）"
                  : "拖动滑块，或直接输入精确值"}
              </span>
            </div>
            <div className="progress-readout">
              <span className={`progress-state${form.status === "done" ? " is-done" : form.status === "blocked" ? " is-blocked" : Number(form.progress) > 0 ? " is-doing" : ""}`}>
                <i />{statuses.find((x) => x.code === form.status)?.name ?? "—"}
              </span>
              {hasChildren ? (
                <>
                  <span className="progress-number" aria-label="完成度百分比">
                    <span>{form.progress}</span>
                    <span>%</span>
                  </span>
                  <input type="hidden" name="progress" value={form.progress} />
                </>
              ) : (
                <label className="progress-number">
                  <input name="progress" type="number" min={0} max={100} value={form.progress} onChange={(e) => set("progress", e.target.value)} aria-label="完成度百分比" />
                  <span>%</span>
                </label>
              )}
            </div>
          </div>
          <div className={`progress-track${Number(form.progress) >= 100 ? " is-done" : ""}`}>
            <div className="progress-segments" aria-hidden />
            <div className="progress-segments progress-segments-fill" aria-hidden style={{ clipPath: `inset(0 ${100 - Math.max(0, Math.min(100, Number(form.progress) || 0))}% 0 0)` }} />
            {hasChildren ? null : (
              <input
                type="range"
                className="progress-range"
                min={0}
                max={100}
                step={5}
                value={Number(form.progress) || 0}
                onChange={(e) => set("progress", e.target.value)}
                aria-label="拖动设置完成度"
              />
            )}
          </div>
          <div className="progress-scale" aria-hidden>
            {[0, 25, 50, 75, 100].map((v) => (
              <span key={v} className={Number(form.progress) >= v ? "is-past" : ""}>{v}%</span>
            ))}
          </div>
        </div>
      </div>

      {draftAt ? (
        <div className="tiny dim" style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <span>已恢复草稿（{new Date(draftAt).toLocaleTimeString("zh-CN")}）</span>
          <button className="btn btn-ghost btn-sm" type="button" onClick={discard}>放弃草稿</button>
        </div>
      ) : null}

      {state.error ? (
        <div className="state-error">
          <span>{state.error}</span>
          {state.conflict ? <button className="btn btn-ghost btn-sm" name="force" value="1">覆盖保存</button> : null}
        </div>
      ) : null}

      <div className="set-actions">
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "保存中…" : "保存"}</button>
        <span className="tiny dim">草稿自动保存在本机；保存使用乐观锁（updatedAt），冲突时可覆盖保存。</span>
      </div>
    </form>
  );
}
