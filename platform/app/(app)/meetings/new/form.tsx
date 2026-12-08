"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createMeeting, type MeetingCreateState } from "../actions";

function nextHourLocal() {
  const now = new Date();
  const cn = new Date(now.getTime() + 8 * 3600_000);
  cn.setUTCHours(cn.getUTCHours() + 1, 0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${cn.getUTCFullYear()}-${pad(cn.getUTCMonth() + 1)}-${pad(cn.getUTCDate())}T${pad(cn.getUTCHours())}:00`;
}

export function MeetingForm({ projects, defaultProjectId }: { projects: { id: number; name: string }[]; defaultProjectId: number }) {
  const [state, action, pending] = useActionState<MeetingCreateState, FormData>(createMeeting, {});

  return (
    <form action={action} className="set-form">
      <label className="field">
        <span className="field-label">归属项目<span className="req">*</span></span>
        <select className="select" name="projectId" defaultValue={defaultProjectId}>
          {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </label>
      <label className="field">
        <span className="field-label">会议主题<span className="req">*</span></span>
        <input className="input" name="title" placeholder="例如：周例会 · 集成联调进度对齐" required />
      </label>
      <div className="set-grid">
        <label className="field">
          <span className="field-label">开始时间<span className="req">*</span></span>
          <input className="input" type="datetime-local" name="startAt" defaultValue={nextHourLocal()} required />
        </label>
        <label className="field">
          <span className="field-label">时长（小时）</span>
          <input className="input" name="durationHours" type="number" min={0.5} max={12} step={0.5} defaultValue={1} />
        </label>
        <label className="field">
          <span className="field-label">地点（可选）</span>
          <input className="input" name="location" placeholder="会议室 / 线上链接" />
        </label>
      </div>
      <label className="field">
        <span className="field-label">议程（可选，每行一项）</span>
        <textarea className="input" name="agenda" rows={4} placeholder={"1. 上周进展\n2. 风险与阻塞\n3. 本周计划"} />
      </label>
      {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
      <div className="set-actions">
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "创建中…" : "创建会议"}</button>
        <Link className="btn btn-ghost btn-sm" href="/meetings">取消</Link>
      </div>
    </form>
  );
}
