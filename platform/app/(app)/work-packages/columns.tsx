"use client";

import { useState } from "react";
import { saveColumns } from "./columns-action";

export const COLUMNS = [
  { key: "start", label: "开始" },
  { key: "due", label: "截止" },
  { key: "completed", label: "完成时间" },
  { key: "progress", label: "进度" },
  { key: "estimate", label: "预估" },
  { key: "type", label: "类型" },
  { key: "assignee", label: "负责人" },
] as const;

export function ColumnSettings({ hidden }: { hidden: string[] }) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<string[]>(hidden);

  const toggle = (key: string) => {
    setState((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  return (
    <div style={{ position: "relative" }}>
      <button className="btn btn-ghost btn-sm" onClick={() => setOpen((v) => !v)}>列设置</button>
      {open ? (
        <div className="pop" style={{ position: "absolute", top: "calc(100% + 6px)", right: 0, zIndex: 30 }}>
          <div className="pop-title">显示列</div>
          {COLUMNS.map((c) => (
            <label key={c.key} className="pop-col">
              <input type="checkbox" checked={!state.includes(c.key)} onChange={() => toggle(c.key)} />
              {c.label}
            </label>
          ))}
          <div className="pop-sep" />
          <form action={async () => { await saveColumns(state); setOpen(false); location.reload(); }}>
            <button className="btn btn-primary btn-sm" style={{ width: "100%" }} type="submit">保存</button>
          </form>
        </div>
      ) : null}
    </div>
  );
}
