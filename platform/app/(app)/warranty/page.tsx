export const dynamic = "force-dynamic";

import { prisma } from "@/lib/db";
import { warrantyState } from "@/lib/data/portfolio";
import { getSessionUser } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { scopedProjectIds } from "@/lib/data/scope";
import { fmtYMD } from "@/lib/format";
import { WarrantyEditLink } from "./edit-link";

export default async function WarrantyPage() {
  const user = await getSessionUser();
  const memberships = user
    ? await prisma.projectMember.findMany({ where: { userId: user.id }, select: { projectId: true, role: { select: { code: true } } } })
    : [];
  const roleOf = new Map(memberships.map((m) => [m.projectId, m.role.code]));
  const ids = user ? await scopedProjectIds(user.id, user.isAdmin) : [];
  const projects = await prisma.project.findMany({
    where: {
      id: { in: ids },
      OR: [{ warrantyEnd: { not: null } }, { serviceEndDate: { not: null } }],
    },
    orderBy: { warrantyEnd: "asc" },
    select: { id: true, code: true, name: true, warrantyEnd: true, serviceEndDate: true, warrantySla: true, warrantyOwnerId: true },
  });

  const counts = { active: 0, expiring: 0, expired: 0, none: 0 };
  for (const p of projects) counts[warrantyState(p.warrantyEnd).key as keyof typeof counts] += 1;
  const expiring = counts.expiring + counts.expired;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">维保管理 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{projects.length} 个项目</span></h1>
          <div className="page-sub">质保台账 · 临期/过保 {expiring} 个 · 状态由质保到期日推导</div>
        </div>
      </div>

      <div className="dash-summary mb-3">
        <div className="dash-kpi"><div className="kpi-label">质保项目</div><div className="kpi-value"><b>{projects.length}</b><span>个</span></div></div>
        <div className="dash-kpi"><div className="kpi-label">在保</div><div className="kpi-value"><b>{counts.active}</b><span>个</span></div></div>
        <div className="dash-kpi"><div className="kpi-label">临期</div><div className="kpi-value"><b style={{ color: counts.expiring > 0 ? "var(--amber)" : undefined }}>{counts.expiring}</b><span>个</span></div></div>
        <div className="dash-kpi"><div className="kpi-label">已过保</div><div className="kpi-value"><b style={{ color: counts.expired > 0 ? "var(--red)" : undefined }}>{counts.expired}</b><span>个</span></div></div>
        <div className="dash-kpi"><div className="kpi-label">未进入质保</div><div className="kpi-value"><b>{counts.none}</b><span>个</span></div></div>
      </div>

      <div className="card">
        <div className="card-head"><div className="card-title">质保台账</div></div>
        <div className="card-body" style={{ padding: 0 }}>
          <table className="data">
            <thead><tr><th style={{ width: 100 }}>编号</th><th>项目</th><th style={{ width: 96 }} className="col-num">质保到期</th><th style={{ width: 110 }}>状态</th><th style={{ width: 110 }}>操作</th></tr></thead>
            <tbody>
              {projects.map((p) => {
                const s = warrantyState(p.warrantyEnd);
                return (
                  <tr key={p.id}>
                    <td className="mono">{p.code}</td>
                    <td>{p.name}<div className="tiny dim">{p.warrantySla ?? "—"}</div></td>
                    <td className="col-num sm dim">{p.warrantyEnd ? fmtYMD(p.warrantyEnd) : "—"}</td>
                    <td><span className={`badge ${s.badge}`}>{s.label}</span></td>
                    <td>
                      {(() => {
                        const role = roleOf.get(p.id);
                        return user?.isAdmin || (role && can(role as Parameters<typeof can>[0], "project.editInfo", { isAdmin: user?.isAdmin })) ? (
                          <WarrantyEditLink projectId={p.id} name={p.name} />
                        ) : (
                          <span className="tiny dim">无编辑权限</span>
                        );
                      })()}
                    </td>
                  </tr>
                );
              })}
              {projects.length === 0 ? <tr><td colSpan={5} className="sm dim">你参与的项目暂无质保信息</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
