"use client";

import { useActionState } from "react";
import { addMissingPhases, type EditProjectState } from "./actions";

export function TemplatePanel({ projectId, template, label, phases }: { projectId: number; template: string; label: string; phases: string[] }) {
  const [state, action, pending] = useActionState<EditProjectState, FormData>(addMissingPhases, {});

  return (
    <div className="card form-page" style={{ marginTop: 14 }}>
      <div className="card-head">
        <div className="card-title">阶段模板</div>
        <div className="right"><span className="tiny dim">当前：{label}</span></div>
      </div>
      <div className="card-body">
        <p className="sm dim" style={{ lineHeight: 1.9 }}>
          该项目创建时使用「{label}」模板。如果阶段工作包被删掉了，可以在这里补齐；不会重复创建已有阶段。
        </p>
        <div className="row" style={{ gap: 8, flexWrap: "wrap", marginTop: 6 }}>
          {phases.map((p) => <span key={p} className="badge badge-outline">阶段：{p}</span>)}
        </div>
        <form action={action} style={{ marginTop: 12 }}>
          <input type="hidden" name="projectId" value={projectId} />
          <button className="btn btn-ghost btn-sm" type="submit" disabled={pending}>{pending ? "补齐中…" : "补齐缺失阶段"}</button>
          {state.error ? <span className="tiny" style={{ color: "var(--red)", marginLeft: 8 }}>{state.error}</span> : null}
        </form>
      </div>
    </div>
  );
}
