"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { moveCard } from "./actions";
import { fmtMD } from "@/lib/format";

const KIND_BADGE: Record<string, string> = {
  wp: "badge-gray", risk: "badge-amber", vuln: "badge-violet", req: "badge-blue", bug: "badge-violet",
};
const KIND_LABEL: Record<string, string> = { wp: "工作包", risk: "风险", vuln: "漏洞", req: "需求", bug: "缺陷" };

export type BoardCard = {
  id: string;
  code: string;
  title: string;
  meta?: string;
  due?: string;
  kind: string;
  href: string;
  movable: boolean;
};

export function BoardGrid({
  columns,
  cards,
  draggable,
}: {
  columns: { key: string; name: string }[];
  cards: Record<string, BoardCard[]>;
  draggable: boolean;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const onDrop = (colKey: string) => {
    const cardId = dragging;
    setOver(null);
    setDragging(null);
    if (!cardId) return;
    const numeric = Number(cardId);
    if (!Number.isFinite(numeric)) return;

    startTransition(async () => {
      const res = await moveCard(numeric, colKey);
      if (res.error) {
        setMsg({ kind: "error", text: res.error });
      } else {
        setMsg({ kind: "ok", text: "状态已更新" });
      }
      setTimeout(() => setMsg(null), 2500);
      router.refresh();
    });
  };

  return (
    <>
      <div className="board board-grid">
        {columns.map((col) => {
          const list = cards[col.key] ?? [];
          return (
            <div
              className={`board-col${over === col.key ? " is-drop" : ""}`}
              key={col.key}
              onDragOver={(e) => {
                if (!draggable) return;
                e.preventDefault();
                setOver(col.key);
              }}
              onDragLeave={() => setOver((v) => (v === col.key ? null : v))}
              onDrop={(e) => {
                if (!draggable) return;
                e.preventDefault();
                onDrop(col.key);
              }}
            >
              <div className="board-col-head">
                <span className="name">{col.name}</span>
                <span className="n">{list.length}</span>
              </div>
              <div className="board-cards">
                {list.map((c) => (
                  <div
                    key={c.id}
                    className={`bcard${dragging === c.id ? " is-dragging" : ""}${c.movable ? " is-movable" : ""}`}
                    draggable={draggable && c.movable}
                    onDragStart={() => setDragging(c.id)}
                    onDragEnd={() => { setDragging(null); setOver(null); }}
                    title={c.movable ? "拖到其他列即可改状态" : undefined}
                  >
                    <Link href={c.href} style={{ display: "block", textDecoration: "none", color: "inherit" }} draggable={false}>
                      <div className="bcard-top">
                        <span className={`badge ${KIND_BADGE[c.kind] ?? "badge-gray"}`} style={{ height: 18 }}>{KIND_LABEL[c.kind] ?? c.kind}</span>
                        <span className="bcard-id mono" style={{ marginLeft: "auto" }}>{c.code}</span>
                      </div>
                      <div className="bcard-title" style={{ fontSize: 12.5, lineHeight: 1.5, margin: "6px 0" }}>{c.title}</div>
                      <div className="bcard-foot" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span className="tiny dim">{c.due ? fmtMD(new Date(c.due)) : "—"}</span>
                        <span className="tiny dim">{c.meta}</span>
                      </div>
                    </Link>
                  </div>
                ))}
                {list.length === 0 ? <div className="tiny dim" style={{ padding: "10px 4px" }}>暂无卡片</div> : null}
              </div>
            </div>
          );
        })}
      </div>

      {msg ? (
        <div className="flash-toast" role="status" style={{ borderColor: msg.kind === "error" ? "var(--red)" : "var(--brand)" }}>
          <span style={{ color: msg.kind === "error" ? "var(--red)" : "var(--brand)" }}>{msg.kind === "error" ? "✕" : "✓"}</span>
          <span style={{ flex: 1 }}>{msg.text}</span>
        </div>
      ) : null}
    </>
  );
}
