export const dynamic = "force-dynamic";

import Link from "next/link";
import { portfolio } from "@/lib/data/portfolio";
import { getSessionUser } from "@/lib/auth";
import { canCreateProject } from "./new/actions";
import { scopedProjectIds } from "@/lib/data/scope";
import { ProjectRowMenu } from "./project-row-menu";
import { OpenProject } from "./open-project";
import { prisma } from "@/lib/db";
import { can } from "@/lib/domain/permissions";
import { fmtYMD } from "@/lib/format";

const STATUS: Record<string, { label: string; badge: string }> = {
  planning: { label: "规划中", badge: "badge-gray" },
  active: { label: "进行中", badge: "badge-blue" },
  delivered: { label: "已交付", badge: "badge-green" },
  paused: { label: "暂停", badge: "badge-amber" },
};
const HEALTH: Record<string, { label: string; badge: string }> = {
  normal: { label: "正常", badge: "badge-green" },
  at_risk: { label: "有风险", badge: "badge-amber" },
  critical: { label: "严重", badge: "badge-red" },
};

export default async function PortfolioPage() {
  const user = await getSessionUser();
  const canCreate = user ? await canCreateProject(user.id) : false;
  // 非管理员只看自己参与的项目；管理员看全部
  const ids = user ? await scopedProjectIds(user.id, user.isAdmin) : [];
  const rows = user?.isAdmin ? await portfolio() : await portfolio(ids);

  const archivedProjects = user
    ? await prisma.project.findMany({
        where: { archivedAt: { not: null }, id: { in: user.isAdmin ? undefined : ids } },
        orderBy: { archivedAt: "desc" },
        select: { id: true, code: true, name: true, archivedAt: true },
      })
    : [];
  // 逐个项目的角色 → 决定是否显示「彻底删除」（不可恢复，仅项目经理）
  const myRoles = user
    ? new Map(
        (
          await prisma.projectMember.findMany({
            where: { userId: user.id },
            select: { projectId: true, role: { select: { code: true } } },
          })
        ).map((m) => [m.projectId, m.role.code] as const)
      )
    : new Map<number, string>();
  const visibilityOf = new Map(
    (
      await prisma.project.findMany({
        where: { id: { in: user?.isAdmin ? undefined : ids } },
        select: { id: true, visibility: true },
      })
    ).map((p) => [p.id, p.visibility])
  );
  const canEditOf = (projectId: number) => {
    if (user?.isAdmin) return true;
    const role = myRoles.get(projectId);
    return Boolean(role) && can(role as "pm" | "member" | "viewer", "project.editInfo", { isAdmin: false });
  };
  const canPurgeOf = (projectId: number) => {
    const role = myRoles.get(projectId);
    return Boolean(role) && can(role as "pm" | "member" | "viewer", "project.purge", { isAdmin: user?.isAdmin });
  };

  const active = rows.filter((r) => r.status === "active").length;
  const atRisk = rows.filter((r) => r.health !== "normal").length;
  const expiring = rows.filter((r) => r.warranty.key === "expiring" || r.warranty.key === "expired").length;

  return (
    <div className="pf-page">
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">项目总览 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{rows.length} 个项目</span></h1>
          <div className="page-sub">跨项目组合视图 · 质保状态由到期日推导</div>
        </div>
        {canCreate ? (
          <div className="page-actions">
            <Link className="btn btn-primary btn-sm" href="/portfolio/new">新建项目</Link>
          </div>
        ) : null}
      </div>

      <div className="card pf-sheet">
        <div className="pf-stats">
          <div className="pf-stat"><span>项目</span><b>{rows.length}</b></div>
          <div className="pf-stat"><span>进行中</span><b>{active}</b></div>
          <div className="pf-stat"><span>有风险</span><b>{atRisk}</b></div>
          <div className="pf-stat"><span>质保临期 / 过保</span><b>{expiring}</b></div>
        </div>
        <div className="table-scroll">
          <table className="data pf-table">
            <thead>
              <tr>
                <th>项目</th>
                <th style={{ width: 128 }}>状态</th>
                <th style={{ width: 82 }}>负责人</th>
                <th style={{ width: 160 }}>工作包</th>
                <th style={{ width: 128 }}>风险 / 漏洞</th>
                <th style={{ width: 96 }} className="col-num">计划完成</th>
                <th style={{ width: 136 }}>质保</th>
                <th style={{ width: 148 }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const st = STATUS[p.status] ?? { label: p.status, badge: "badge-gray" };
                const he = HEALTH[p.health] ?? { label: p.health, badge: "badge-gray" };
                const pct = p.wps > 0 ? Math.round((p.done / p.wps) * 100) : 0;
                return (
                  <tr key={p.id}>
                    <td>
                      <OpenProject projectId={p.id} name={p.name} />
                      <div className="pf-project-sub">
                        <span className="mono">{p.code}</span>
                        <span className="dim">·</span>
                        <span>{p.client}</span>
                      </div>
                    </td>
                    <td>
                      <div className="pf-badges">
                        <span className={`badge ${st.badge}`}>{st.label}</span>
                        <span className={`badge ${he.badge}`}>{he.label}</span>
                      </div>
                    </td>
                    <td className="sm">{p.manager}</td>
                    <td>
                      {p.wps > 0 ? (
                        <div className="pf-work" title={`已完成 ${p.done} / 共 ${p.wps} 个工作包`}>
                          <span className="pf-work-num"><b>{p.done}</b> / {p.wps} 个 · {pct}%</span>
                          <span className="pf-work-bar"><i style={{ width: `${pct}%` }} /></span>
                        </div>
                      ) : (
                        <span className="tiny dim">—</span>
                      )}
                    </td>
                    <td>
                      <div className="pf-issues">
                        {p.risks > 0 ? <span className="is-open">风险 <b>{p.risks}</b></span> : null}
                        {p.vulns > 0 ? <span className="is-open">漏洞 <b>{p.vulns}</b></span> : null}
                        {p.risks === 0 && p.vulns === 0 ? <span className="dim">—</span> : null}
                      </div>
                    </td>
                    <td className="col-num sm dim">{fmtYMD(p.dueDate)}</td>
                    <td><span className={`badge ${p.warranty.badge}`}>{p.warranty.label}</span></td>
                    <td><ProjectRowMenu projectId={p.id} name={p.name} archived={false} visibility={visibilityOf.get(p.id)} canEdit={canEditOf(p.id)} canPurge={canPurgeOf(p.id)} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="table-foot">
          <span>共 {rows.length} 个项目</span>
          <span className="dim" style={{ marginLeft: "auto" }}>质保状态由 `warrantyEnd` 推导，不落库</span>
        </div>
      </div>

      {archivedProjects.length > 0 ? (
        <div className="card pf-sheet" style={{ marginTop: 16 }}>
          <div className="card-head">
            <div className="card-title">已归档项目</div>
            <div className="right"><span className="tiny dim">{archivedProjects.length} 个 · 恢复后可继续使用</span></div>
          </div>
          <div className="table-scroll">
            <table className="data pf-table pf-arch-table">
              <thead><tr><th>项目</th><th style={{ width: 140 }}>归档时间</th><th style={{ width: 200 }}>操作</th></tr></thead>
              <tbody>
                {archivedProjects.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <span className="strong">{p.name}</span>
                      <div className="pf-project-sub"><span className="mono">{p.code}</span></div>
                    </td>
                    <td className="sm dim">{p.archivedAt ? fmtYMD(p.archivedAt) : "—"}</td>
                    <td><ProjectRowMenu projectId={p.id} name={p.name} archived canPurge={canPurgeOf(p.id)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
