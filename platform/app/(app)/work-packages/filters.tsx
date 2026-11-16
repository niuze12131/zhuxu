"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

type Option = { code: string; name: string };

export function WorkPackageFilters({
  statuses,
  members,
  current,
}: {
  statuses: Option[];
  members: { id: number; name: string }[];
  current: { status?: string; assignee?: string; q?: string; size?: string };
}) {
  const router = useRouter();
  const sp = useSearchParams();

  const apply = useCallback(
    (patch: Record<string, string | undefined>) => {
      const next = new URLSearchParams(sp.toString());
      Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
      next.delete("page");
      router.push(`/work-packages${next.toString() ? "?" + next.toString() : ""}`);
    },
    [router, sp],
  );

  return (
    <div className="toolbar" style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
      <label className="search" style={{ width: 220 }}>
        <input
          className="input"
          defaultValue={current.q ?? ""}
          placeholder="搜索主题或编号…"
          onKeyDown={(e) => {
            if (e.key === "Enter") apply({ q: (e.target as HTMLInputElement).value || undefined });
          }}
        />
      </label>
      <select className="select" style={{ width: 150 }} value={current.status ?? ""} onChange={(e) => apply({ status: e.target.value || undefined })}>
        <option value="">全部状态</option>
        {statuses.map((s) => <option key={s.code} value={s.code}>{s.name}</option>)}
      </select>
      <select className="select" style={{ width: 150 }} value={current.assignee ?? ""} onChange={(e) => apply({ assignee: e.target.value || undefined })}>
        <option value="">全部负责人</option>
        {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
      </select>
      <select className="select" style={{ width: 118 }} value={current.size ?? "20"} onChange={(e) => apply({ size: e.target.value === "20" ? undefined : e.target.value })}>
        <option value="20">每页 20</option>
        <option value="100">每页 100</option>
        <option value="500">每页 500</option>
      </select>
      <button className="chip" onClick={() => router.push("/work-packages")}>清空筛选</button>
    </div>
  );
}
