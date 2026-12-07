"use client";

import { useEffect, useState } from "react";
import { undoSbulk, type BulkState } from "./actions";

const KEY = "zx.bulkUndo";

type UndoPayload = { prev: { id: number; statusId: number; progress: number }[]; until: number; count: number };

export function BulkBar() {
  const [selected, setSelected] = useState<number[]>([]);
  const [undo, setUndo] = useState<UndoPayload | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  // 勾选
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const cell = (e.target as HTMLElement).closest("[data-row-check]");
      if (!cell) return;
      e.preventDefault();
      const id = Number((cell as HTMLElement).dataset.rowCheck);
      setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
      cell.classList.toggle("is-checked");
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // 跨刷新保留撤销窗口
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(KEY);
      if (!raw) return;
      const p = JSON.parse(raw) as UndoPayload;
      if (p.until > Date.now()) {
        setUndo(p);
        setMsg(`已更新 ${p.count} 项`);
      } else {
        sessionStorage.removeItem(KEY);
      }
    } catch { /* 忽略 */ }
  }, []);

  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => {
      sessionStorage.removeItem(KEY);
      setUndo(null);
      setMsg(null);
    }, Math.max(0, undo.until - Date.now()));
    return () => clearTimeout(t);
  }, [undo]);

  async function applyStatus(status: string) {
    if (!selected.length) { setMsg("请先选择工作包"); return; }
    const fd = new FormData();
    fd.set("ids", selected.join(","));
    fd.set("status", status);
    const res = await fetch("/work-packages/bulk", { method: "POST", body: fd });
    const data = (await res.json()) as BulkState;
    if (data.error) { setMsg(data.error); return; }
    const payload: UndoPayload = { prev: data.undo!.prev, until: Date.now() + 6000, count: selected.length };
    sessionStorage.setItem(KEY, JSON.stringify(payload));
    location.reload();
  }

  async function doUndo() {
    if (!undo) return;
    await undoSbulk(JSON.stringify(undo.prev));
    sessionStorage.removeItem(KEY);
    setUndo(null);
    setMsg("已撤销");
    location.reload();
  }

  // 没有选择、也没有撤销/提示时不占位
  if (selected.length === 0 && !undo && !msg) return null;

  return (
    <div className="toolbar" style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <span className="tiny dim">已选 {selected.length} 项</span>
      <select className="select" style={{ width: 150 }} defaultValue="" onChange={(e) => { if (e.target.value) applyStatus(e.target.value); e.currentTarget.value = ""; }}>
        <option value="">批量改状态…</option>
        <option value="not_started">未开始</option>
        <option value="in_progress">进行中</option>
        <option value="blocked">阻塞</option>
        <option value="done">已完成</option>
      </select>
      <button className="btn btn-ghost btn-sm" onClick={() => { setSelected([]); document.querySelectorAll(".row-check.is-checked").forEach((el) => el.classList.remove("is-checked")); }}>取消选择</button>
      {msg ? <span className="tiny" style={{ color: "var(--brand)" }}>{msg}</span> : null}
      {undo ? <button className="btn btn-ghost btn-sm" onClick={doUndo}>撤销</button> : null}
    </div>
  );
}
