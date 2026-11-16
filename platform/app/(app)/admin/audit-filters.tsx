"use client";

import { useRouter } from "next/navigation";

export function AuditFiltersBar({
  actions,
  users,
  current,
}: {
  actions: string[];
  users: { id: number; name: string }[];
  current: { action?: string; actor?: string; days?: string };
}) {
  const router = useRouter();
  const apply = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams();
    const merged = { ...current, ...patch };
    Object.entries(merged).forEach(([k, v]) => v && next.set(k, String(v)));
    router.push(`/admin${next.toString() ? "?" + next.toString() : ""}`);
  };

  const qs = new URLSearchParams();
  if (current.action) qs.set("action", current.action);
  if (current.actor) qs.set("actor", current.actor);
  if (current.days) qs.set("days", current.days);

  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", padding: "10px 12px", borderBottom: "1px solid var(--line-2)", flexWrap: "wrap" }}>
      <select className="select" style={{ width: 150 }} value={current.action ?? ""} onChange={(e) => apply({ action: e.target.value || undefined })}>
        <option value="">全部动作</option>
        {actions.map((a) => <option key={a} value={a}>{a}</option>)}
      </select>
      <select className="select" style={{ width: 130 }} value={current.actor ?? ""} onChange={(e) => apply({ actor: e.target.value || undefined })}>
        <option value="">全部操作人</option>
        {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
      </select>
      <select className="select" style={{ width: 110 }} value={current.days ?? ""} onChange={(e) => apply({ days: e.target.value || undefined })}>
        <option value="">全部时间</option>
        <option value="1">近 1 天</option>
        <option value="7">近 7 天</option>
        <option value="30">近 30 天</option>
      </select>
      <button className="btn btn-ghost btn-sm" onClick={() => router.push("/admin")}>清空</button>
      <a className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }} href={`/api/audit/export${qs.toString() ? "?" + qs.toString() : ""}`}>导出 CSV</a>
    </div>
  );
}
