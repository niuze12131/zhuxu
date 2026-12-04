"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { updateWorkPackage, type UpdateState } from "./actions";

type Draft = {
  subject: string; note: string; status: string; priority: string;
  assigneeId: string; parentId: string; startDate: string; dueDate: string; estimatedHours: string; progress: string; at: number;
};

const draftKey = (id: number) => `zx.draft.wp.${id}`;

export function WpEditor({
  wp,
  statuses,
  priorities,
  members,
  parents,
  editable,
}: {
  wp: {
    id: number;
    subject: string;
    note: string;
    statusCode: string;
    priorityCode: string;
    assigneeId: number;
    parentId: number;
    startDate: string;
    dueDate: string;
    estimatedHours: string;
    progress: number;
    updatedAt: string;
  };
  statuses: { code: string; name: string }[];
  priorities: { code: string; name: string }[];
  members: { id: number; name: string }[];
  parents: { id: number; code: string; subject: string }[];
  editable: boolean;
}) {
  const [state, action, pending] = useActionState<UpdateState, FormData>(updateWorkPackage, {});

  const initial: Omit<Draft, "at"> = {
    subject: wp.subject,
    note: wp.note,
    status: wp.statusCode,
    priority: wp.priorityCode,
    assigneeId: String(wp.assigneeId),
    parentId: String(wp.parentId),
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
      const d = JSON.parse(raw) as Draft;
      const { at, ...rest } = d;
      if (JSON.stringify(rest) !== JSON.stringify(initial)) {
        setForm(rest);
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

  useEffect(() => {
    if (state.ok) {
      localStorage.removeItem(draftKey(wp.id));
      setDraftAt(null);
    }
  }, [state.ok, wp.id]);

  // 服务端数据变化时（保存后刷新 / 他人修改）同步表单，避免显示旧值
  useEffect(() => {
    if (state.ok) setForm(initial);
  }, [wp.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const discard = () => {
    localStorage.removeItem(draftKey(wp.id));
    setDraftAt(null);
    setForm(initial);
  };

  if (!editable) {
    return (
      <div className="card">
        <div className="card-head"><div className="card-title">属性</div></div>
        <div className="card-body sm" style={{ display: "grid", gap: 8, lineHeight: 1.9 }}>
          <div>状态：<b>{statuses.find((s) => s.code === wp.statusCode)?.name}</b></div>
          <div>负责人：<b>{members.find((m) => m.id === wp.assigneeId)?.name ?? "未指派"}</b></div>
          <div>优先级：<b>{priorities.find((p) => p.code === wp.priorityCode)?.name ?? "—"}</b></div>
          <div>计划：{wp.startDate} → {wp.dueDate}</div>
          <div>预估工时：{wp.estimatedHours || "—"} · 完成度 {wp.progress}%</div>
          <p className="tiny dim">当前角色只读；如需修改请联系项目经理。</p>
        </div>
      </div>
    );
  }

  return (
    <form action={action} className="card">
      <input type="hidden" name="id" value={wp.id} />
      <input type="hidden" name="baseVersionAt" value={wp.updatedAt} />
      <div className="card-head">
        <div className="card-title">属性</div>
        <div className="right">
          {draftAt ? <span className="tiny dim">草稿 {new Date(draftAt).toLocaleTimeString("zh-CN")}</span> : null}
        </div>
      </div>
      <div className="card-body" style={{ display: "grid", gap: 10 }}>
        <label className="field">
          <span className="field-label">标题</span>
          <input className="input" name="subject" value={form.subject} onChange={(e) => set("subject", e.target.value)} required />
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
          <span className="field-label">父工作包</span>
          <select className="select" name="parentId" value={form.parentId} onChange={(e) => set("parentId", e.target.value)}>
            <option value="0">— 无（顶层）—</option>
            {parents.map((p) => <option key={p.id} value={p.id}>{p.code} {p.subject}</option>)}
          </select>
        </label>

        <div className="set-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <label className="field">
            <span className="field-label">开始</span>
            <input className="input" type="date" name="startDate" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">截止</span>
            <input className="input" type="date" name="dueDate" value={form.dueDate} onChange={(e) => set("dueDate", e.target.value)} />
          </label>
        </div>

        <div className="set-grid" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <label className="field">
            <span className="field-label">预估工时</span>
            <input className="input" name="estimatedHours" type="number" min={0} max={9999} value={form.estimatedHours} onChange={(e) => set("estimatedHours", e.target.value)} />
          </label>
          <label className="field">
            <span className="field-label">完成度 %</span>
            <input className="input" name="progress" type="number" min={0} max={100} value={form.progress} onChange={(e) => set("progress", e.target.value)} />
          </label>
        </div>

        <label className="field">
          <span className="field-label">备注（进展）</span>
          <textarea className="input" name="note" rows={4} placeholder="例如：接口已联调通过，等待甲方确认验收时间" value={form.note} onChange={(e) => set("note", e.target.value)} />
        </label>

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
        {state.ok ? <div className="tiny" style={{ color: "var(--brand)" }}>已保存</div> : null}

        <button className="btn btn-primary btn-sm" type="submit" disabled={pending} style={{ justifySelf: "start" }}>
          {pending ? "保存中…" : "保存"}
        </button>
        <p className="tiny dim">草稿自动保存在本机；保存使用乐观锁（updatedAt），冲突时可覆盖保存。</p>
      </div>
    </form>
  );
}
