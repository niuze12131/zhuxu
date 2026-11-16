"use client";

import { useState, useTransition } from "react";
import { addComment, addRelation, removeRelation, toggleWatch } from "./collab-actions";

export function WatchButton({ wpId, watching }: { wpId: number; watching: boolean }) {
  const [on, setOn] = useState(watching);
  const [pending, start] = useTransition();
  return (
    <button
      className={`btn btn-sm ${on ? "btn-primary" : "btn-ghost"}`}
      disabled={pending}
      onClick={() => start(async () => setOn((await toggleWatch(wpId)).watching))}
    >
      {on ? "已关注" : "关注"}
    </button>
  );
}

export function RelationPanel({
  wpId,
  predecessors,
  successors,
  candidates,
  editable,
}: {
  wpId: number;
  predecessors: { id: number; code: string; subject: string; status: string }[];
  successors: { id: number; code: string; subject: string; status: string }[];
  candidates: { id: number; code: string; subject: string }[];
  editable: boolean;
}) {
  return (
    <div className="card">
      <div className="card-head"><div className="card-title">依赖关系</div><div className="right"><span className="tiny dim">前置 {predecessors.length} · 后置 {successors.length}</span></div></div>
      <div className="card-body" style={{ display: "grid", gap: 8 }}>
        {predecessors.length === 0 && successors.length === 0 ? <span className="sm dim">暂无依赖。</span> : null}
        {predecessors.map((r) => (
          <div key={`p-${r.id}`} className="row" style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span className="badge badge-outline" style={{ flex: "none" }}>前置</span>
            <a className="sm" href={`/work-packages/${r.id}`} style={{ flex: 1 }}>{r.code} {r.subject}</a>
            <span className="tiny dim">{r.status}</span>
            {editable ? (
              <form action={removeRelation}>
                <input type="hidden" name="wpId" value={wpId} />
                <input type="hidden" name="relationId" value={r.id} />
                <button className="btn btn-ghost btn-sm" type="submit">移除</button>
              </form>
            ) : null}
          </div>
        ))}
        {successors.map((r) => (
          <div key={`s-${r.id}`} className="row" style={{ display: "flex", gap: 8, alignItems: "center" }}>
            <span className="badge badge-amber" style={{ flex: "none" }}>后置</span>
            <a className="sm" href={`/work-packages/${r.id}`} style={{ flex: 1 }}>{r.code} {r.subject}</a>
            <span className="tiny dim">{r.status}</span>
            {editable ? (
              <form action={removeRelation}>
                <input type="hidden" name="wpId" value={wpId} />
                <input type="hidden" name="relationId" value={r.id} />
                <button className="btn btn-ghost btn-sm" type="submit">移除</button>
              </form>
            ) : null}
          </div>
        ))}
        {editable ? (
          <form action={addRelation} style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 4 }}>
            <input type="hidden" name="wpId" value={wpId} />
            <select className="select" name="direction" style={{ width: 96 }}>
              <option value="after">后置于</option>
              <option value="before">前置为</option>
            </select>
            <select className="select" name="toId" style={{ flex: 1 }}>
              {candidates.map((c) => <option key={c.id} value={c.id}>{c.code} {c.subject}</option>)}
            </select>
            <button className="btn btn-ghost btn-sm" type="submit">添加</button>
          </form>
        ) : null}
      </div>
    </div>
  );
}

export function CommentPanel({
  wpId,
  comments,
  names,
  canComment,
}: {
  wpId: number;
  comments: { id: number; body: string; createdAt: string; authorId: number }[];
  names: Record<number, string>;
  canComment: boolean;
}) {
  return (
    <div className="card">
      <div className="card-head"><div className="card-title">评论</div><div className="right"><span className="tiny dim">{comments.length} 条</span></div></div>
      <div className="card-body" style={{ display: "grid", gap: 10 }}>
        {comments.map((c) => (
          <div key={c.id} style={{ borderLeft: "2px solid var(--line)", paddingLeft: 10 }}>
            <div className="tiny dim">{names[c.authorId] ?? "未知"} · {new Date(c.createdAt).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}</div>
            <div className="sm" style={{ marginTop: 2, lineHeight: 1.7, color: "var(--text-2)", whiteSpace: "pre-wrap" }}>{c.body}</div>
          </div>
        ))}
        {comments.length === 0 ? <span className="sm dim">还没有评论。</span> : null}
        {canComment ? (
          <form action={addComment} style={{ display: "grid", gap: 6 }}>
            <input type="hidden" name="wpId" value={wpId} />
            <textarea className="input" name="body" rows={2} placeholder="写下评论，关注者会收到通知…" />
            <button className="btn btn-primary btn-sm" type="submit" style={{ justifySelf: "start" }}>发表评论</button>
          </form>
        ) : <span className="tiny dim">只读观察者不能评论。</span>}
      </div>
    </div>
  );
}
