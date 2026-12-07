"use client";

import { useActionState } from "react";
import { deleteMeeting, updateMeeting, type MeetingEditState } from "../actions";

export function MeetingEditForm({
  meeting,
  editable,
}: {
  meeting: { id: number; title: string; startAt: string; durationHours: number; location: string };
  editable: boolean;
}) {
  const [state, action, pending] = useActionState<MeetingEditState, FormData>(updateMeeting, {});
  if (!editable) return null;

  return (
    <div className="card">
      <div className="card-head"><div className="card-title">会议信息</div></div>
      <div className="card-body">
        <form action={action} className="set-form">
          <input type="hidden" name="id" value={meeting.id} />
          <label className="field">
            <span className="field-label">主题</span>
            <input className="input" name="title" defaultValue={meeting.title} required />
          </label>
          <div className="set-grid">
            <label className="field">
              <span className="field-label">开始时间</span>
              <input className="input" type="datetime-local" name="startAt" defaultValue={meeting.startAt} required />
            </label>
            <label className="field">
              <span className="field-label">时长（小时）</span>
              <input className="input" type="number" step="0.5" min="0.5" max="12" name="durationHours" defaultValue={meeting.durationHours} />
            </label>
            <label className="field">
              <span className="field-label">地点</span>
              <input className="input" name="location" defaultValue={meeting.location} />
            </label>
          </div>
          {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
          <div className="set-actions">
            <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "保存中…" : "保存会议"}</button>
          </div>
        </form>
        <form action={deleteMeeting} style={{ marginTop: 10 }}>
          <input type="hidden" name="id" value={meeting.id} />
          <button className="btn btn-ghost btn-sm" type="submit" style={{ color: "var(--red)" }}>删除会议</button>
        </form>
      </div>
    </div>
  );
}
