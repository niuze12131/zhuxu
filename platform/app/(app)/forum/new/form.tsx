"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createThread, type ThreadState } from "../actions";

export function ThreadForm({
  projectId,
  projects,
  categories,
  defaultCategory,
}: {
  projectId: number;
  projects: { id: number; name: string }[];
  categories: { code: string; name: string }[];
  defaultCategory?: string;
}) {
  const [state, action, pending] = useActionState<ThreadState, FormData>(createThread, {});

  return (
    <form action={action} className="set-form">
      <div className="set-grid">
        <label className="field" style={{ gridColumn: "1 / -1" }}>
          <span className="field-label">发到项目</span>
          <select className="select" name="projectId" defaultValue={projectId}>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <div className="field" style={{ gridColumn: "1 / -1" }}>
          <span className="field-label">分类</span>
          <div className="cat-pick">
            {categories.map((c, i) => (
              <label key={c.code} className={`cat-option${c.code === (defaultCategory ?? categories[0]?.code) ? " is-default" : ""}`}>
                <input type="radio" name="category" value={c.code} defaultChecked={c.code === (defaultCategory ?? categories[0]?.code)} required />
                <span className={`forum-cat cat-${c.code}`}>{c.name}</span>
                <span className="cat-option-hint">
                  {c.code === "notice" ? "公告与节点" : c.code === "qa" ? "问题求助" : "经验方法"}
                </span>
              </label>
            ))}
          </div>
        </div>
        <label className="field" style={{ gridColumn: "1 / -1" }}>
          <span className="field-label">标题<span className="req">*</span></span>
          <input className="input" name="title" placeholder="一句话说清要讨论什么" required />
        </label>
        <label className="field" style={{ gridColumn: "1 / -1" }}>
          <span className="field-label">正文<span className="req">*</span></span>
          <textarea className="input" name="body" rows={9} placeholder="背景、现象、已尝试的办法、希望得到什么帮助…" required />
        </label>
      </div>
      {state.error ? <div className="state-error"><span>{state.error}</span></div> : null}
      <div className="set-actions">
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "发布中…" : "发布帖子"}</button>
        <Link className="btn btn-ghost btn-sm" href="/forum">取消</Link>
      </div>
      <p className="tiny dim">发布后会进入帖子详情，作者可编辑；项目经理可置顶或关闭。输入 <b>@姓名</b> 可提及本项目成员，被 @ 的成员会收到站内通知。</p>
    </form>
  );
}
