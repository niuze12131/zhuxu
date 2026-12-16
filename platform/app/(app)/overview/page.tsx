export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentProject } from "@/lib/data/work-packages";
import { overview } from "@/lib/data/overview";
import { fmtMD, fmtDT } from "@/lib/format";
import { getSessionUser, projectRole } from "@/lib/auth";
import { isOrgVisible } from "@/lib/data/scope";
import { can } from "@/lib/domain/permissions";

const HEALTH: Record<string, { label: string; badge: string }> = {
  normal: { label: "正常", badge: "badge-green" },
  at_risk: { label: "有风险", badge: "badge-amber" },
  critical: { label: "严重", badge: "badge-red" },
};
const LEVEL: Record<string, string> = { severe: "严重", high: "高", mid: "中" };

export default async function OverviewPage() {
  const project = await currentProject();
  if (!project) return null;
  const user = await getSessionUser();
  const membership = user ? await projectRole(user.id, project.id) : null;
  const canEdit = Boolean(membership && can(membership.role, "project.editInfo", { isAdmin: user?.isAdmin }));
  // 组织内公开的项目：非成员也能看，但只读 —— 页头明确告知，避免点了按钮才发现没权限
  const readOnlyPublic = !membership && (await isOrgVisible(project.id));
  const o = await overview(project.id);
  const health = HEALTH[o.project.health] ?? { label: o.project.health, badge: "badge-gray" };
  const percent = o.total ? Math.round((o.done / o.total) * 100) : 0;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">概览 <span className={`badge ${health.badge}`}>{health.label}</span></h1>
          <div className="page-sub">
            {readOnlyPublic ? <span className="badge badge-outline" style={{ marginRight: 8 }}>组织内公开 · 只读</span> : null}
            {o.project.name}<span className="dim">·</span>
            {fmtMD(o.project.startDate)} → {fmtMD(o.project.dueDate)}
            {o.project.warrantyEnd ? <><span className="dim">·</span>质保至 {fmtMD(o.project.warrantyEnd)}</> : null}
          </div>
        </div>
        <div className="page-actions">
          {canEdit ? <Link className="btn btn-primary btn-sm" href="/overview/edit">编辑项目</Link> : null}
          <Link className="btn btn-ghost btn-sm" href="/weekly">查看周报</Link>
          <Link className="btn btn-ghost btn-sm" href="/gantt">时间线</Link>
        </div>
      </div>

      <div className="grid-4 mb-3">
        {[
          ["完成率", `${percent}%`, `${o.done}/${o.total} 个工作包`],
          ["进行中", String(o.inProgress), "条工作包"],
          ["逾期", String(o.overdue), "条未完成"],
          ["阻塞", String(o.blocked), "条需协调"],
        ].map(([label, value, meta]) => (
          <div className="card kpi" key={label}>
            <div className="kpi-label">{label}</div>
            <div className="kpi-value"><b>{value}</b></div>
            <div className="kpi-meta">{meta}</div>
          </div>
        ))}
      </div>

      <div className="split">
        <div className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">近期里程碑</div><div className="right"><Link className="tiny" href="/gantt">时间线</Link></div></div>
            <div className="card-body">
              {o.milestones.map((m) => (
                <div key={m.id} className="acct-row">
                  <span className="acct-k"><Link href={`/work-packages/${m.id}`}>{m.subject}</Link></span>
                  <span className="acct-v">{fmtMD(m.dueDate)} · {m.status.name}</span>
                </div>
              ))}
              {o.milestones.length === 0 ? <span className="sm dim">暂无里程碑</span> : null}
            </div>
          </div>

          <div className="card">
            <div className="card-head"><div className="card-title">风险与问题</div><div className="right"><Link className="tiny" href="/risks">全部</Link></div></div>
            <div className="card-body">
              {o.risks.map((r) => (
                <div key={r.id} className="acct-row">
                  <span className="acct-k"><Link href={`/risks/${r.id}`}>{r.wp.subject}</Link></span>
                  <span className="acct-v">{r.category === "risk" ? "风险" : "问题"} · {LEVEL[r.level] ?? r.level}{r.dueDate ? ` · ${fmtMD(r.dueDate)}` : ""}</span>
                </div>
              ))}
              {o.risks.length === 0 ? <span className="sm dim">无未关闭风险</span> : null}
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">最近动态</div></div>
            <div className="card-body" style={{ display: "grid", gap: 8 }}>
              {o.activity.map((a) => (
                <div key={a.id} className="sm" style={{ display: "flex", gap: 8 }}>
                  <span className="mono tiny dim" style={{ flex: "none" }}>{fmtDT(a.createdAt)}</span>
                  <span style={{ color: "var(--text-2)" }}>{o.actorName.get(a.actorId) ?? "系统"} {a.summary ?? a.action}</span>
                </div>
              ))}
              {o.activity.length === 0 ? <span className="sm dim">暂无动态</span> : null}
            </div>
          </div>
          <div className="card">
            <div className="card-head"><div className="card-title">快捷入口</div></div>
            <div className="card-body" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {[["工作包", "/work-packages"], ["看板", "/board"], ["交付物", "/deliverables"], ["到期提醒", "/reminders"], ["需求登记", "/reqbug"]].map(([label, href]) => (
                <Link key={href} className="btn btn-ghost btn-sm" href={href}>{label}</Link>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
