"use client";

import { useEffect, useState } from "react";
import { useActionState } from "react";
import { deleteThread, toggleThread, updateThread, type ThreadEditState } from "../actions";

export function ThreadManage({
  thread,
  canManage,
  isAuthor,
}: {
  thread: { id: number; title: string; body: string; pinned: boolean; closed: boolean };
  canManage: boolean;
  isAuthor: boolean;
}) {
  const [state, action, pending] = useActionState<ThreadEditState, FormData>(updateThread, {});
  const [editing, setEditing] = useState(false);
  const [justSaved, setJustSaved] = useState(false);

  useEffect(() => {
    if (state.ok) {
      setJustSaved(true);
      setEditing(false);
      const t = setTimeout(() => setJustSaved(false), 2000);
      return () => clearTimeout(t);
    }
  }, [state.ok]);

  if (!canManage && !isAuthor) return null;

  return (
    <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
      {isAuthor || canManage ? (
        <button className="btn btn-ghost btn-sm" type="button" onClick={() => setEditing((v) => !v)}>
          {editing ? "取消编辑" : "编辑帖子"}
        </button>
      ) : null}

      {canManage ? (
        <>
          <form action={toggleThread} style={{ display: "inline" }}>
            <input type="hidden" name="id" value={thread.id} />
            <input type="hidden" name="field" value="pinned" />
            <button className="btn btn-ghost btn-sm" type="submit">{thread.pinned ? "取消置顶" : "置顶"}</button>
          </form>
          <form action={toggleThread} style={{ display: "inline" }}>
            <input type="hidden" name="id" value={thread.id} />
            <input type="hidden" name="field" value="closed" />
            <button className="btn btn-ghost btn-sm" type="submit">{thread.closed ? "重新打开" : "关闭帖子"}</button>
          </form>
          <form action={deleteThread} style={{ display: "inline" }}>
            <input type="hidden" name="id" value={thread.id} />
            <button className="btn btn-ghost btn-sm" type="submit" style={{ color: "var(--red)" }}>删除帖子</button>
          </form>
        </>
      ) : null}

      {editing ? (
        <form action={action} className="set-form" style={{ width: "100%", marginTop: 10 }}>
          <input type="hidden" name="id" value={thread.id} />
          <label className="field">
            <span className="field-label">标题</span>
            <input className="input" name="title" defaultValue={thread.title} required />
          </label>
          <label className="field">
            <span className="field-label">内容</span>
            <textarea className="input" name="body" rows={4} defaultValue={thread.body} required />
          </label>
          {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
          <div className="set-actions">
            <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "保存中…" : "保存帖子"}</button>
            {justSaved ? <span className="tiny" style={{ color: "var(--brand)" }}>已保存</span> : null}
          </div>
        </form>
      ) : null}
    </div>
  );
}
