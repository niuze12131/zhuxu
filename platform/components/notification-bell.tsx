"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Item = { id: number; kind: string; title: string; body: string | null; link: string | null; readAt: string | null; createdAt: string };

const KINDS: { key: string; label: string }[] = [
  { key: "", label: "全部" },
  { key: "assign", label: "指派" },
  { key: "due", label: "到期" },
  { key: "comment", label: "评论" },
  { key: "note", label: "备注" },
  { key: "status", label: "状态" },
  { key: "weekly", label: "周报" },
  { key: "delivery", label: "投递" },
];

export function NotificationBell() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [items, setItems] = useState<Item[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [kind, setKind] = useState("");
  const boxRef = useRef<HTMLDivElement>(null);

  const load = useCallback(async (k: string) => {
    const res = await fetch(`/api/notifications${k ? `?kind=${k}` : ""}`);
    if (!res.ok) return;
    const data = await res.json();
    setUnread(data.unread ?? 0);
    setItems(data.items ?? []);
    setCounts(data.counts ?? {});
  }, []);

  useEffect(() => { load(""); }, [load]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onClick); document.removeEventListener("keydown", onKey); };
  }, [open]);

  async function markAll() {
    const res = await fetch("/api/notifications/read", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({}) });
    if (res.ok) { const d = await res.json(); setUnread(d.unread ?? 0); setItems((prev) => prev.map((i) => ({ ...i, readAt: i.readAt ?? new Date().toISOString() }))); }
  }

  async function openItem(item: Item) {
    if (!item.readAt) await fetch("/api/notifications/read", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ids: [item.id] }) });
    setOpen(false);
    if (item.link) router.push(item.link);
    else router.refresh();
    load(kind);
  }

  return (
    <div ref={boxRef} style={{ position: "relative" }}>
      <button className="icon-btn" title="通知" onClick={() => { setOpen((v) => !v); if (!open) load(kind); }}>
        <span aria-hidden style={{ fontSize: 15, lineHeight: 1 }}>◔</span>
        {unread > 0 ? (
          <span className="dot" style={{ display: "grid", placeItems: "center" }}>
            <span style={{ fontSize: 8, color: "#fff", lineHeight: 1 }}>{unread > 9 ? "9+" : unread}</span>
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="notify-panel" role="dialog" aria-label="通知">
          <div className="np-head">
            <span>通知{unread ? ` · ${unread} 条未读` : ""}</span>
            <button className="btn btn-quiet btn-sm" onClick={markAll} disabled={!unread}>全部已读</button>
          </div>
          <div className="np-kinds" role="tablist" aria-label="通知类型">
            {KINDS.map((k) => (
              <button
                key={k.key}
                role="tab"
                aria-selected={kind === k.key}
                className={`chip${kind === k.key ? " is-on" : ""}`}
                style={{ height: 22, fontSize: 11, padding: "0 8px" }}
                onClick={() => { setKind(k.key); load(k.key); }}
              >
                {k.label}
                {k.key && counts[k.key] ? <span className="tiny" style={{ marginLeft: 4 }}>{counts[k.key]}</span> : null}
              </button>
            ))}
          </div>
          {items.length === 0 ? <div className="pal-empty">暂无通知</div> : null}
          <div style={{ borderTop: "1px solid var(--line)", padding: "8px 12px" }}>
            <a className="sm" href="/reminders">查看全部到期提醒 →</a>
          </div>
          {items.map((i) => (
            <button key={i.id} className={`notify-item${i.readAt ? " is-read" : ""}`} onClick={() => openItem(i)} style={{ width: "100%", textAlign: "left", background: "transparent", border: 0, cursor: "pointer" }}>
              <span className="dot" />
              <div>
                <p>{i.title}</p>
                {i.body ? <div className="tiny dim" style={{ marginTop: 2 }}>{i.body.slice(0, 60)}</div> : null}
                <div className="t">{new Date(i.createdAt).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })}</div>
              </div>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
