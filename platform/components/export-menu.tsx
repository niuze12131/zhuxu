"use client";

import { useState } from "react";

const FIELDS: Record<string, { key: string; label: string; on: boolean }[]> = {
  wp: [
    { key: "code", label: "编号", on: true }, { key: "subject", label: "工作包", on: true },
    { key: "type", label: "类型", on: true }, { key: "status", label: "状态", on: true },
    { key: "priority", label: "优先级", on: true }, { key: "owner", label: "负责人", on: true },
    { key: "start", label: "开始", on: true }, { key: "due", label: "截止", on: true },
    { key: "progress", label: "进度", on: true }, { key: "estimate", label: "预估工时", on: false },
  ],
  vuln: [
    { key: "code", label: "编号", on: true }, { key: "title", label: "漏洞", on: true },
    { key: "level", label: "等级", on: true }, { key: "status", label: "状态", on: true },
    { key: "asset", label: "资产", on: true }, { key: "found", label: "发现", on: false },
    { key: "due", label: "期限", on: true }, { key: "cvss", label: "CVSS", on: false },
  ],
  reqbug: [
    { key: "code", label: "编号", on: true }, { key: "kind", label: "类型", on: true },
    { key: "title", label: "标题", on: true }, { key: "module", label: "模块", on: true },
    { key: "status", label: "状态", on: true }, { key: "level", label: "级别", on: true },
    { key: "version", label: "版本", on: false }, { key: "expect", label: "期望日期", on: true },
  ],
};

export function ExportMenu({ type, label = "导出" }: { type: "wp" | "vuln" | "reqbug"; label?: string }) {
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<string[]>(FIELDS[type].filter((f) => f.on).map((f) => f.key));
  const [fmt, setFmt] = useState<"csv" | "xlsx">("csv");

  const toggle = (k: string) => setSel((prev) => (prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]));

  const run = () => {
    if (!sel.length) return;
    window.location.href = `/api/export?type=${type}&fields=${sel.join(",")}&format=${fmt}`;
    setOpen(false);
  };

  return (
    <div style={{ position: "relative" }}>
      <button className="btn btn-ghost btn-sm" onClick={() => setOpen((v) => !v)}>{label}</button>
      {open ? (
        <div className="pop" style={{ position: "absolute", right: 0, top: "calc(100% + 6px)", width: 220, zIndex: 30 }}>
          <div className="pop-title">导出字段</div>
          {FIELDS[type].map((f) => (
            <label key={f.key} className="pop-col">
              <input type="checkbox" checked={sel.includes(f.key)} onChange={() => toggle(f.key)} />
              {f.label}
            </label>
          ))}
          <div className="pop-sep" />
          <div className="pop-col" style={{ gap: 10 }}>
            <label className="sm"><input type="radio" checked={fmt === "csv"} onChange={() => setFmt("csv")} /> CSV</label>
            <label className="sm"><input type="radio" checked={fmt === "xlsx"} onChange={() => setFmt("xlsx")} /> XLSX</label>
          </div>
          <button className="btn btn-primary btn-sm" style={{ width: "100%" }} onClick={run}>导出 {fmt.toUpperCase()}</button>
          <div className="tiny dim" style={{ padding: "4px 6px" }}>{fmt === "csv" ? "UTF-8 BOM，Excel 直接打开" : "原生 xlsx，可直接编辑"}</div>
        </div>
      ) : null}
    </div>
  );
}
