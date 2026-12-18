"use client";

import { useActionState } from "react";
import { deleteMeeting, updateMeeting, type MeetingEditState } from "../actions";

export function MeetingEditForm({
  meeting,
  editable,
}: {
  meeting: {
    id: number;
    title: string;
    startAt: string;
    location: string;
    participants: string;
    conclusion: string;
  };
  editable: boolean;
}) {
  const [state, action, pending] = useActionState<MeetingEditState, FormData>(updateMeeting, {});

  if (!editable) {
    return (
      <div className="card">
        <div className="card-head"><div className="card-title">会议结论</div></div>
        <div className="card-body">
          <div className="sm" style={{ marginBottom: 8 }}>
            <span className="dim">参会人：</span>{meeting.participants || "—"}
          </div>
          {meeting.conclusion ? (
            <div className="sm" style={{ whiteSpace: "pre-wrap", lineHeight: 1.8, color: "var(--text-2)" }}>{meeting.conclusion}</div>
          ) : (
            <span className="sm dim">暂无会议结论。</span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="card">
      <div className="card-head"><div className="card-title">会议信息</div></div>
      <div className="card-body">
        <form id={`meeting-edit-${meeting.id}`} action={action} className="set-form">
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
              <span className="field-label">地点</span>
              <input className="input" name="location" defaultValue={meeting.location} />
            </label>
            <label className="field">
              <span className="field-label">参会人</span>
              <input className="input" name="participants" defaultValue={meeting.participants} placeholder="如：周维、林岚" />
            </label>
          </div>
          <label className="field">
            <span className="field-label">会议结论</span>
            <textarea className="input" name="conclusion" rows={5} defaultValue={meeting.conclusion} placeholder="会议达成了什么结论、下一步做什么…" />
          </label>
          {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
        </form>
        {/* 操作按钮统一放右下角，水平并排 */}
        <div className="set-actions" style={{ justifyContent: "flex-end", marginTop: 12 }}>
          <form action={deleteMeeting}>
            <input type="hidden" name="id" value={meeting.id} />
            <button className="btn btn-ghost btn-sm" type="submit" style={{ color: "var(--red)" }}>删除会议</button>
          </form>
          <button className="btn btn-primary btn-sm" type="submit" form={`meeting-edit-${meeting.id}`} disabled={pending}>
            {pending ? "保存中…" : "保存会议"}
          </button>
        </div>
      </div>
    </div>
  );
}
