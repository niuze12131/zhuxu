"use client";

import { useActionState } from "react";
import { deleteDocument, updateDocument, type DocEditState } from "../actions";

export function DocEditForm({ doc, editable }: { doc: { id: number; title: string; category: string }; editable: boolean }) {
  const [state, action, pending] = useActionState<DocEditState, FormData>(updateDocument, {});
  if (!editable) return null;

  return (
    <div className="card">
      <div className="card-head"><div className="card-title">文档信息</div></div>
      <div className="card-body">
        <form action={action} className="set-form">
          <input type="hidden" name="id" value={doc.id} />
          <label className="field">
            <span className="field-label">标题</span>
            <input className="input" name="title" defaultValue={doc.title} required />
          </label>
          <label className="field">
            <span className="field-label">分类</span>
            <select className="select" name="category" defaultValue={doc.category}>
              <option value="requirement">需求</option>
              <option value="design">设计</option>
              <option value="acceptance">验收</option>
              <option value="security">安全</option>
              <option value="weekly">周报</option>
              <option value="other">其他</option>
            </select>
          </label>
          {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
          <div className="set-actions">
            <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "保存中…" : "保存"}</button>
          </div>
        </form>
        <form action={deleteDocument} style={{ marginTop: 10 }}>
          <input type="hidden" name="id" value={doc.id} />
          <button className="btn btn-ghost btn-sm" type="submit" style={{ color: "var(--red)" }}>删除文档</button>
        </form>
      </div>
    </div>
  );
}
