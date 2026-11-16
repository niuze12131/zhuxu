"use client";

import { useActionState, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { deleteView, saveView, type ViewState } from "./actions";

type Saved = { id: number; name: string; filters: unknown };

export function ViewsMenu({
  saved,
  builtin,
  current,
}: {
  saved: Saved[];
  builtin: { key: string; name: string }[];
  current: { status?: string; assignee?: string; q?: string };
}) {
  const router = useRouter();
  const sp = useSearchParams();
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ViewState, FormData>(saveView, {});

  const applyFilters = (f: Record<string, string>) => {
    const next = new URLSearchParams();
    Object.entries(f).forEach(([k, v]) => v && next.set(k, v));
    router.push(`/work-packages${next.toString() ? "?" + next.toString() : ""}`);
    setOpen(false);
  };

  return (
    <div style={{ position: "relative" }}>
      <button className="btn btn-ghost btn-sm" onClick={() => setOpen((v) => !v)}>
        视图 <span className="mono tiny">▾</span>
      </button>
      {open ? (
        <div className="pop" style={{ position: "absolute", top: "calc(100% + 6px)", left: 0, zIndex: 30 }}>
          <div className="pop-title">内置视图</div>
          {builtin.map((v) => (
            <button key={v.key} className="pop-item" onClick={() => {
              if (v.key === "all") applyFilters({});
              if (v.key === "mine") applyFilters({ status: "in_progress" });
              if (v.key === "overdue") applyFilters({ status: "blocked" });
            }}>{v.name}</button>
          ))}
          {saved.length ? (
            <>
              <div className="pop-sep" />
              <div className="pop-title">我的视图</div>
              {saved.map((v) => (
                <div key={v.id} style={{ display: "flex", alignItems: "center" }}>
                  <button className="pop-item" style={{ flex: 1 }} onClick={() => applyFilters((v.filters ?? {}) as Record<string, string>)}>{v.name}</button>
                  <form action={deleteView}>
                    <input type="hidden" name="id" value={v.id} />
                    <button className="icon-btn" title="删除视图" style={{ width: 22, height: 22 }}>×</button>
                  </form>
                </div>
              ))}
            </>
          ) : null}
          <div className="pop-sep" />
          <form action={action} style={{ display: "grid", gap: 6, padding: "4px 6px 6px" }}>
            <input className="input" name="name" placeholder="视图名称" style={{ height: 28 }} />
            <input type="hidden" name="status" value={sp.get("status") ?? ""} />
            <input type="hidden" name="assignee" value={sp.get("assignee") ?? ""} />
            <input type="hidden" name="q" value={sp.get("q") ?? ""} />
            <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>{pending ? "保存中…" : "保存当前筛选"}</button>
            {state.error ? <span className="tiny" style={{ color: "var(--red)" }}>{state.error}</span> : null}
            {state.ok ? <span className="tiny" style={{ color: "var(--brand)" }}>已保存</span> : null}
          </form>
        </div>
      ) : null}
    </div>
  );
}
