"use client";

import { useActionState, useState } from "react";
import { createThread, type ThreadState } from "./actions";

export function NewThread({ projectId, categories }: { projectId: number; categories: { code: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ThreadState, FormData>(createThread, {});

  return (
    <div style={{ position: "relative" }}>
      <button className="btn btn-primary btn-sm" onClick={() => setOpen((v) => !v)}>发新帖</button>
      {open ? (
        <form action={action} className="pop" style={{ position: "absolute", right: 0, top: "calc(100% + 6px)", width: 300, zIndex: 30, display: "grid", gap: 8, padding: 10 }}>
          <input type="hidden" name="projectId" value={projectId} />
          <select className="select" name="category">{[...categories].map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}</select>
          <input className="input" name="title" placeholder="标题" />
          <textarea className="input" name="body" rows={4} placeholder="正文" />
          <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "发布中…" : "发布"}</button>
          {state.error ? <span className="tiny" style={{ color: "var(--red)" }}>{state.error}</span> : null}
        </form>
      ) : null}
    </div>
  );
}
