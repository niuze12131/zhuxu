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
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">项目总览 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{rows.length} 个项目</span></h1>
          <div className="page-sub">跨项目组合视图 · 进行中 {active} · 有风险 {atRisk} · 质保临期/过保 {expiring}</div>
        </div>
        {canCreate ? (
          <div className="page-actions">
            <Link className="btn btn-primary btn-sm" href="/portfolio/new">新建项目</Link>
          </div>
        ) : null}
      </div>

      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          <table className="data">
            <thead>
              <tr>
                <th style={{ width: 110 }}>编号</th>
                <th>项目</th>
                <th style={{ width: 64 }}>状态</th>
                <th style={{ width: 68 }}>健康度</th>
                <th style={{ width: 64 }}>经理</th>
                <th style={{ width: 64 }} className="col-num">工作包</th>
                <th style={{ width: 56 }} className="col-num">风险</th>
                <th style={{ width: 56 }} className="col-num">漏洞</th>
                <th style={{ width: 90 }} className="col-num">计划完成</th>
                <th style={{ width: 110 }}>质保</th>
                <th style={{ width: 96 }}>操作</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const st = STATUS[p.status] ?? { label: p.status, badge: "badge-gray" };
                const he = HEALTH[p.health] ?? { label: p.health, badge: "badge-gray" };
                return (
                  <tr key={p.id}>
                    <td className="mono">{p.code}</td>
                    <td>
                      <OpenProject projectId={p.id} name={p.name} />
                      <div className="tiny dim">{p.client}</div>
                    </td>
                    <td><span className={`badge ${st.badge}`}>{st.label}</span></td>
                    <td><span className={`badge ${he.badge}`}>{he.label}</span></td>
                    <td className="sm">{p.manager}</td>
                    <td className="col-num sm">{p.wps || "—"}</td>
                    <td className="col-num sm">{p.risks || "—"}</td>
                    <td className="col-num sm">{p.vulns || "—"}</td>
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
          <div className="card" style={{ marginTop: 16 }}>
            <div className="card-head">
              <div className="card-title">已归档项目</div>
              <div className="right"><span className="tiny dim">{archivedProjects.length} 个 · 恢复后可继续使用</span></div>
            </div>
            <div className="card-body" style={{ padding: 0 }}>
              <table className="data">
                <thead><tr><th style={{ width: 110 }}>编号</th><th>项目</th><th style={{ width: 140 }}>归档时间</th><th style={{ width: 200 }}>操作</th></tr></thead>
                <tbody>
                  {archivedProjects.map((p) => (
                    <tr key={p.id}>
                      <td className="mono">{p.code}</td>
                      <td>{p.name}</td>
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
