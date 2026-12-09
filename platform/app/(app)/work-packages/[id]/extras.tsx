"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { NoteBody } from "@/components/note-body";
import { addTimeEntry, addWpNote, deleteTimeEntry, deleteWpAttachment, deleteWpNote, uploadWpAttachment, type AttachmentState, type NoteState, type TimeState , uploadNoteImage } from "./actions";

export function AttachmentPanel({
  wpId,
  items,
  editable,
  today,
}: {
  wpId: number;
  items: { id: number; filename: string; size: number; createdAt: string; uploader: string }[];
  editable: boolean;
  today: string;
}) {
  const [state, action, pending] = useActionState<AttachmentState, FormData>(uploadWpAttachment, {});

  return (
    <div className="card">
      <div className="card-head"><div className="card-title">附件</div><div className="right"><span className="tiny dim">{items.length} 个 · ≤5MB</span></div></div>
      <div className="card-body" style={{ display: "grid", gap: 8 }}>
        {items.length === 0 ? <span className="sm dim">暂无附件。</span> : null}
        {items.map((a) => (
          <div key={a.id} style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <a className="sm" href={`/api/attachments/${a.id}`} style={{ flex: 1 }}>{a.filename}</a>
            <span className="tiny dim">{Math.max(1, Math.round(a.size / 1024))} KB</span>
            <span className="tiny dim">{a.uploader}</span>
            {editable ? (
              <form action={deleteWpAttachment}>
                <input type="hidden" name="attachmentId" value={a.id} />
                <button className="btn btn-ghost btn-sm" type="submit" style={{ color: "var(--red)" }}>删除</button>
              </form>
            ) : null}
          </div>
        ))}

        {editable ? (
          <form action={action} style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 4, flexWrap: "wrap" }}>
            <input type="hidden" name="wpId" value={wpId} />
            <input className="input" type="file" name="file" accept=".pdf,.docx,.xlsx,.png,.jpg,.jpeg,.txt,.md" style={{ flex: 1, minWidth: 220 }} required />
            <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "上传中…" : "上传"}</button>
            <span className="tiny dim">支持 pdf/docx/xlsx/png/jpg/txt/md</span>
          </form>
        ) : null}
        {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
        {state.ok ? <div className="tiny" style={{ color: "var(--brand)" }}>{state.message}</div> : null}
        <span className="tiny dim" style={{ display: "none" }}>{today}</span>
      </div>
    </div>
  );
}

export function TimePanel({
  wpId,
  entries,
  estimated,
  today,
  canDeleteOthers,
}: {
  wpId: number;
  entries: { id: number; userId: number; userName: string; hours: number; spentOn: string; note: string | null; mine: boolean }[];
  estimated: number | null;
  today: string;
  canDeleteOthers: boolean;
}) {
  const [state, action, pending] = useActionState<TimeState, FormData>(addTimeEntry, {});
  const [hours, setHours] = useState("2");
  const actual = entries.reduce((s, e) => s + e.hours, 0);

  return (
    <div className="card">
      <div className="card-head">
        <div className="card-title">工时记录</div>
        <div className="right">
          <span className="tiny dim">
            实际 {actual}h{estimated ? ` / 预估 ${estimated}h` : ""}
          </span>
        </div>
      </div>
      <div className="card-body" style={{ display: "grid", gap: 8 }}>
        {entries.length === 0 ? <span className="sm dim">还没有工时记录。</span> : null}
        {entries.map((e) => (
          <div key={e.id} style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span className="mono sm dim" style={{ minWidth: 84 }}>{e.spentOn}</span>
            <span className="sm" style={{ minWidth: 60 }}>{e.userName}</span>
            <span className="sm" style={{ fontWeight: 600, minWidth: 48 }}>{e.hours}h</span>
            <span className="sm dim" style={{ flex: 1 }}>{e.note ?? ""}</span>
            {e.mine || canDeleteOthers ? (
              <form action={deleteTimeEntry}>
                <input type="hidden" name="entryId" value={e.id} />
                <button className="btn btn-ghost btn-sm" type="submit">删除</button>
              </form>
            ) : null}
          </div>
        ))}

        <form action={action} style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 4, flexWrap: "wrap" }}>
          <input type="hidden" name="wpId" value={wpId} />
          <input className="input" type="date" name="spentOn" defaultValue={today} style={{ width: 150 }} />
          <input className="input" name="hours" type="number" step="0.25" min={0.25} max={24} value={hours} onChange={(e) => setHours(e.target.value)} style={{ width: 90 }} />
          <input className="input" name="note" placeholder="备注（可选）" style={{ flex: 1, minWidth: 160 }} />
          <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "登记中…" : "登记工时"}</button>
        </form>
        {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
        {state.ok ? <div className="tiny" style={{ color: "var(--brand)" }}>已登记</div> : null}
      </div>
    </div>
  );
}


export function NotePanel({
  wpId,
  notes,
  canWrite,
  canDeleteOthers,
}: {
  wpId: number;
  notes: { id: number; body: string; createdAt: string; authorName: string; mine: boolean }[];
  canWrite: boolean;
  canDeleteOthers: boolean;
}) {
  const [state, action, pending] = useActionState<NoteState, FormData>(addWpNote, {});
  const [body, setBody] = useState("");
  const [uploading, setUploading] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // 每次动作返回后清空输入（成功才清）
  useEffect(() => {
    if (state.ok) setBody("");
  }, [state]);

  async function insertImage(file: File) {
    setUploading(true);
    setImgError(null);
    try {
      const fd = new FormData();
      fd.append("wpId", String(wpId));
      fd.append("file", file);
      const res = await uploadNoteImage(fd);
      if (res.error || !res.url) {
        setImgError(res.error ?? "上传失败");
        return;
      }
      const md = `\n![${file.name}](${res.url})\n`;
      const pos = taRef.current?.selectionStart ?? body.length;
      setBody((prev) => prev.slice(0, pos) + md + prev.slice(pos));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="card">
      <div className="card-head"><div className="card-title">进展备注</div><div className="right"><span className="tiny dim">{notes.length} 条</span></div></div>
      <div className="card-body" style={{ display: "grid", gap: 10 }}>
        {notes.length === 0 ? <span className="sm dim">还没有备注。</span> : null}
        {notes.map((n) => (
          <div key={n.id} className="note-item" style={{ borderLeft: "2px solid var(--line)", paddingLeft: 10 }}>
            <NoteBody text={n.body} className="sm" />
            <div style={{ display: "flex", gap: 8, alignItems: "center", marginTop: 2 }}>
              <span className="tiny dim">{n.authorName} · {n.createdAt}</span>
              {n.mine || canDeleteOthers ? (
                <form action={deleteWpNote}>
                  <input type="hidden" name="noteId" value={n.id} />
                  <button className="btn btn-ghost btn-sm" type="submit" style={{ padding: "0 6px", height: 22 }}>删除</button>
                </form>
              ) : null}
            </div>
          </div>
        ))}

        {canWrite ? (
          <form action={action} style={{ display: "grid", gap: 6, marginTop: 4 }}>
            <input type="hidden" name="wpId" value={wpId} />
            <textarea
              ref={taRef}
              className="input"
              name="body"
              rows={3}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              onPaste={(e) => {
                const file = [...e.clipboardData.items].find((i) => i.type.startsWith("image/"))?.getAsFile();
                if (file) { e.preventDefault(); void insertImage(file); }
              }}
              onDrop={(e) => {
                const file = [...e.dataTransfer.files].find((f) => f.type.startsWith("image/"));
                if (file) { e.preventDefault(); void insertImage(file); }
              }}
              onDragOver={(e) => { if (e.dataTransfer.types.includes("Files")) e.preventDefault(); }}
              placeholder="写点进展，例如：接口已联调通过，等待甲方确认验收时间（可粘贴或拖入图片）"
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              data-note-image
              style={{ display: "none" }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void insertImage(file);
                e.currentTarget.value = "";
              }}
            />
            <div className="set-actions">
              <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "保存中…" : "添加备注"}</button>
              <button className="btn btn-ghost btn-sm" type="button" disabled={uploading} onClick={() => fileRef.current?.click()}>
                {uploading ? "图片上传中…" : "插入图片"}
              </button>
              <span className="tiny dim">支持粘贴 / 拖入 / 选择图片，单张 ≤ 10MB · 备注 ≤ 1000 字</span>
            </div>
            {imgError ? <div className="state-error"><span>{imgError}</span></div> : null}
          </form>
        ) : <span className="tiny dim">只读观察者不能写备注。</span>}
        {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
        {state.ok ? <div className="tiny" style={{ color: "var(--brand)" }}>备注已添加</div> : null}
      </div>
    </div>
  );
}
