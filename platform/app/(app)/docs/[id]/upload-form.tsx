"use client";

import { useActionState, useState } from "react";
import { uploadAttachment, type UploadState } from "../actions";

export function UploadForm({
  documentId,
  attachments,
}: {
  documentId: number;
  attachments: { id: number; filename: string; version: number }[];
}) {
  const [state, action, pending] = useActionState<UploadState, FormData>(uploadAttachment, {});
  const [replaceId, setReplaceId] = useState("");

  return (
    <div className="card">
      <div className="card-head"><div className="card-title">上传附件</div></div>
      <div className="card-body">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            action(new FormData(e.currentTarget));
          }}
          style={{ display: "grid", gap: 8 }}
        >
          <input type="hidden" name="documentId" value={documentId} />
          <input className="input" type="file" name="file" accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg,.txt,.md" />
          <label className="field">
            <span className="field-label">替换已有版本（可选）</span>
            <select className="select" name="supersedes" value={replaceId} onChange={(e) => setReplaceId(e.target.value)}>
              <option value="">不替换，作为新附件</option>
              {attachments.map((a) => (
                <option key={a.id} value={a.id}>{a.filename}（当前 v{a.version}）</option>
              ))}
            </select>
          </label>
          <div className="tiny dim">
            {replaceId ? "新文件将记为下一版本，旧版本保留可追溯。" : "选择替换时，文件版本号自动 +1，旧版本保留在历史里。"}
          </div>
          <button className="btn btn-primary btn-sm" type="submit" disabled={pending} style={{ justifySelf: "start" }}>
            {pending ? "上传中…" : "上传"}
          </button>
          {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
          {state.ok ? <div className="tiny" style={{ color: "var(--brand)" }}>{state.message}</div> : null}
        </form>
      </div>
    </div>
  );
}
