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
  // 筛选时必须留在「审计日志」分区，否则会跳回默认的「组织信息」
  const apply = (patch: Record<string, string | undefined>) => {
    const merged = { ...current, ...patch };
    const next = new URLSearchParams({ tab: "audit" });
    Object.entries(merged).forEach(([k, v]) => v && next.set(k, String(v)));
    router.push(`/admin?${next.toString()}`);
  };

  const qs = new URLSearchParams();
  if (current.action) qs.set("action", current.action);
  if (current.actor) qs.set("actor", current.actor);
  if (current.days) qs.set("days", current.days);

  return (
    <div className="audit-filters">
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
      <button className="btn btn-ghost btn-sm" onClick={() => router.push("/admin?tab=audit")}>清空</button>
      <a className="btn btn-ghost btn-sm" style={{ marginLeft: "auto" }} href={`/api/audit/export${qs.toString() ? "?" + qs.toString() : ""}`}>导出 CSV</a>
    </div>
  );
}
