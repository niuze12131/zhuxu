"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/icons";
import { diffDaysCN } from "@/lib/date";
import { fmtMD } from "@/lib/format";
import { moveCard } from "./actions";

const KIND_BADGE: Record<string, string> = {
  wp: "badge-gray", risk: "badge-amber", vuln: "badge-violet", req: "badge-blue", bug: "badge-violet",
};
const LEVEL_LABEL: Record<string, string> = {
  critical: "严重", severe: "严重", high: "高", medium: "中", mid: "中", normal: "中", minor: "低", low: "低",
};
const LEVEL_BADGE: Record<string, string> = {
  critical: "badge-red", severe: "badge-red", high: "badge-amber",
  medium: "badge-outline", mid: "badge-outline", normal: "badge-outline",
  minor: "badge-gray", low: "badge-gray",
};

export type BoardCard = {
  id: string;
  code: string;
  title: string;
  meta?: string;
  level?: string;
  due?: string;
  kind: string;
  href: string;
  movable: boolean;
  assigneeId?: number | null;
  assigneeName?: string | null;
  progress?: number;
  typeCode?: string;
};

type Column = { key: string; name: string };

/** 卡片右上角「改状态」菜单：不拖拽也能改状态（键盘/触屏可达）。弹层挂到 body，避免被泳道的滚动区域裁切。 */
function MoveMenu({
  card,
  columnKey,
  columns,
  disabled,
  onMove,
}: {
  card: { id: string; code: string };
  columnKey: string;
  columns: Column[];
  disabled: boolean;
  onMove: (cardId: string, colKey: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (menuRef.current?.contains(e.target as Node) || btnRef.current?.contains(e.target as Node)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
  }, [open]);

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const width = 140;
    const height = (columns.length - 1) * 30 + 10;
    const left = Math.min(Math.max(8, r.right - width), window.innerWidth - width - 8);
    const top = r.bottom + 4 + height > window.innerHeight ? Math.max(8, r.top - height - 4) : r.bottom + 4;
    setPos({ top, left });
    setOpen(true);
  };

  return (
    <>
      <button
        ref={btnRef}
        className="bv-more"
        type="button"
        aria-label={`改状态：${card.code}`}
        aria-haspopup="menu"
        aria-expanded={open}
        title="改状态（也可直接拖动）"
        disabled={disabled}
        onClick={toggle}
      >
        <Icon name="i-more" size={14} />
      </button>
      {open && pos
        ? createPortal(
            <div
              ref={menuRef}
              className="bv-menu"
              role="menu"
              aria-label={`把 ${card.code} 移到`}
              style={{ top: pos.top, left: pos.left, width: 140 }}
            >
              {columns
                .filter((c) => c.key !== columnKey)
                .map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    role="menuitem"
                    className="bv-menu-item"
                    disabled={disabled}
                    onClick={() => {
                      setOpen(false);
                      onMove(card.id, c.key);
                    }}
                  >
                    {c.name}
                  </button>
                ))}
            </div>,
            document.body
          )
        : null}
    </>
  );
}

export function BoardGrid({
  columns,
  cards,
  view,
  canDrag,
  today,
}: {
  columns: Column[];
  cards: Record<string, BoardCard[]>;
  view: "wp" | "reg";
  canDrag: boolean;
  today: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [q, setQ] = useState("");
  const [assignee, setAssignee] = useState("all");
  const [hideDone, setHideDone] = useState(false);

  const wpView = view === "wp";
  const todayDate = useMemo(() => new Date(`${today}T00:00:00+08:00`), [today]);

  const { assigneeOptions, hasUnassigned } = useMemo(() => {
    const map = new Map<string, string>();
    let none = false;
    for (const col of columns) {
      for (const c of cards[col.key] ?? []) {
        if (c.assigneeId == null) none = true;
        else map.set(String(c.assigneeId), c.assigneeName ?? `负责人 #${c.assigneeId}`);
      }
    }
    const options = [...map.entries()].sort((a, b) => a[1].localeCompare(b[1], "zh-CN"));
    return { assigneeOptions: options, hasUnassigned: none };
  }, [cards, columns]);

  const needle = q.trim().toLowerCase();

  const filtered = useMemo(() => {
    const result: Record<string, BoardCard[]> = {};
    for (const col of columns) {
      const list = (cards[col.key] ?? [])
        .filter((c) => {
          if (needle && !`${c.code} ${c.title}`.toLowerCase().includes(needle)) return false;
          if (wpView && assignee !== "all") {
            if (assignee === "none" ? c.assigneeId != null : String(c.assigneeId) !== assignee) return false;
          }
          return true;
        })
        .sort((a, b) => {
          const at = a.due ? Date.parse(a.due) : Number.MAX_SAFE_INTEGER;
          const bt = b.due ? Date.parse(b.due) : Number.MAX_SAFE_INTEGER;
          return at - bt || a.code.localeCompare(b.code);
        });
      result[col.key] = list;
    }
    return result;
  }, [cards, columns, needle, assignee, wpView]);

  const shownColumns = wpView && hideDone ? columns.filter((c) => c.key !== "done") : columns;
  const total = shownColumns.reduce((n, c) => n + (filtered[c.key]?.length ?? 0), 0);
  const allTotal = columns.reduce((n, c) => n + (cards[c.key]?.length ?? 0), 0);
  const activeFilter = Boolean(needle) || (wpView && (assignee !== "all" || hideDone));

  const move = (cardId: string, colKey: string) => {
    const numeric = Number(cardId);
    if (!Number.isFinite(numeric)) return;
    startTransition(async () => {
      const res = await moveCard(numeric, colKey);
      setMsg(res.error ? { kind: "error", text: res.error } : { kind: "ok", text: "状态已更新" });
      setTimeout(() => setMsg(null), 2500);
      router.refresh();
    });
  };

  const onDrop = (colKey: string) => {
    const cardId = dragging;
    setDragging(null);
    setOver(null);
    if (!cardId) return;
    move(cardId, colKey);
  };

  return (
    <>
      <div className="bv-sheet">
        <div className="bv-toolbar">
          <label className="bv-search">
            <Icon name="i-search" size={14} />
            <input
              className="input"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜索编号或标题…"
              aria-label="搜索编号或标题"
            />
          </label>
          {wpView ? (
            <>
              <select
                className="select bv-select"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                aria-label="按负责人筛选"
              >
                <option value="all">全部负责人</option>
                {assigneeOptions.map(([id, name]) => (
                  <option key={id} value={id}>{name}</option>
                ))}
                {hasUnassigned ? <option value="none">未指派</option> : null}
              </select>
              <label className="bv-check">
                <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} />
                隐藏已完成
              </label>
            </>
          ) : null}
          <span className="bv-toolbar-right">
            {activeFilter ? `筛选后 ${total} / ${allTotal} 张` : `共 ${total} 张`}
          </span>
        </div>

        <div className="bv-lanes">
          {shownColumns.map((col) => {
            const list = filtered[col.key] ?? [];
            const share = total ? (list.length / total) * 100 : 0;
            return (
              <section
                className={`bv-lane${over === col.key ? " is-drop" : ""}`}
                data-k={col.key}
                key={col.key}
                aria-label={col.name}
                onDragOver={
                  canDrag
                    ? (e) => {
                        e.preventDefault();
                        setOver(col.key);
                      }
                    : undefined
                }
                onDragLeave={canDrag ? () => setOver((v) => (v === col.key ? null : v)) : undefined}
                onDrop={
                  canDrag
                    ? (e) => {
                        e.preventDefault();
                        onDrop(col.key);
                      }
                    : undefined
                }
              >
                <div className="bv-lane-head">
                  <span className="bv-dot" />
                  <span className="bv-lane-name">{col.name}</span>
                  <span className="bv-count">{list.length}</span>
                  <span className="bv-share">{Math.round(share)}%</span>
                </div>
                <div className="bv-meter"><i style={{ width: `${share}%` }} /></div>

                <div className="bv-lane-cards">
                  {list.map((c) => {
                    const dueDate = c.due ? new Date(c.due) : null;
                    const days = dueDate ? diffDaysCN(todayDate, dueDate) : null;
                    const closed = col.key === "done" || col.key === "closed";
                    const late = !closed && days !== null && days < 0;
                    const dueLabel = dueDate ? fmtMD(dueDate) : "—";
                    const dueText =
                      late ? `${dueLabel} · 超期 ${-days!} 天` : !closed && days === 0 ? `${dueLabel} · 今天` : dueLabel;
                    const typeLabel =
                      c.typeCode === "phase" ? "阶段" : c.typeCode === "milestone" ? "里程碑" : "";

                    return (
                      <article
                        className={`bv-card${dragging === c.id ? " is-dragging" : ""}${c.movable ? " is-movable" : ""}`}
                        key={c.id}
                        draggable={canDrag && c.movable}
                        onDragStart={canDrag && c.movable ? () => setDragging(c.id) : undefined}
                        onDragEnd={canDrag && c.movable ? () => { setDragging(null); setOver(null); } : undefined}
                        title={c.movable ? "拖到其他列即可改状态" : undefined}
                      >
                        <Link className="bv-card-link" href={c.href} draggable={false}>
                          <div className={`bv-top${c.movable ? " has-menu" : ""}`}>
                            <span className="mono bv-code">{c.code}</span>
                            {wpView ? (
                              typeLabel ? (
                                <span className={`badge bv-type ${c.typeCode === "milestone" ? "badge-amber" : "badge-outline"}`}>
                                  {typeLabel}
                                </span>
                              ) : null
                            ) : (
                              <span className={`badge bv-type ${KIND_BADGE[c.kind] ?? "badge-gray"}`}>
                                {c.meta ?? c.kind}
                              </span>
                            )}
                          </div>
                          <div className="bv-title">{c.title}</div>
                          {wpView && c.typeCode !== "milestone" && col.key !== "done" ? (
                            <div className="bv-prog">
                              <div className="bv-prog-track"><i style={{ width: `${c.progress ?? 0}%` }} /></div>
                              <span>{c.progress ?? 0}%</span>
                            </div>
                          ) : null}
                          <div className="bv-foot">
                            {wpView ? (
                              c.assigneeName ? (
                                <span className="bv-who">
                                  <span className={`avatar avatar-sm a-${(((c.assigneeId ?? 1) - 1) % 6) + 1}`}>
                                    {c.assigneeName.slice(0, 1)}
                                  </span>
                                  {c.assigneeName}
                                </span>
                              ) : (
                                <span className="bv-who dim">未指派</span>
                              )
                            ) : c.level ? (
                              <span className={`badge ${LEVEL_BADGE[c.level] ?? "badge-gray"}`}>
                                {LEVEL_LABEL[c.level] ?? c.level}
                              </span>
                            ) : null}
                            <span className={`bv-due${late ? " is-late" : ""}`}>{dueText}</span>
                          </div>
                        </Link>
                        {c.movable ? (
                          <MoveMenu
                            card={{ id: c.id, code: c.code }}
                            columnKey={col.key}
                            columns={columns}
                            disabled={pending}
                            onMove={move}
                          />
                        ) : null}
                      </article>
                    );
                  })}
                  {list.length === 0 ? (
                    <div className="bv-empty">
                      暂无卡片
                      {canDrag && wpView ? <span>把卡片拖到这里即可改状态</span> : null}
                    </div>
                  ) : null}
                </div>
              </section>
            );
          })}
        </div>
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
