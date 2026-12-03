export const dynamic = "force-dynamic";

import { prisma } from "@/lib/db";
import { warrantyState } from "@/lib/data/portfolio";
import { getSessionUser } from "@/lib/auth";
import { scopedProjectIds } from "@/lib/data/scope";
import { fmtYMD } from "@/lib/format";

const TICKET: Record<string, { label: string; badge: string }> = {
  pending: { label: "待响应", badge: "badge-gray" },
  handling: { label: "处理中", badge: "badge-blue" },
  closed: { label: "已闭环", badge: "badge-green" },
};

export default async function WarrantyPage() {
  const user = await getSessionUser();
  const ids = user ? await scopedProjectIds(user.id, user.isAdmin) : [];
  const projects = await prisma.project.findMany({
    where: {
      id: { in: ids },
      OR: [{ warrantyEnd: { not: null } }, { serviceEndDate: { not: null } }],
    },
    orderBy: { warrantyEnd: "asc" },
    select: { id: true, code: true, name: true, warrantyEnd: true, serviceEndDate: true, warrantySla: true, warrantyOwnerId: true },
  });
  const tickets = await prisma.maintenanceTicket.findMany({ where: { projectId: { in: ids } }, orderBy: { openedAt: "desc" }, take: 10 });
  const owners = await prisma.user.findMany({ where: { id: { in: [...new Set(tickets.map((t) => t.ownerId).filter(Boolean))] as number[] } }, select: { id: true, name: true } });
  const ownerName = new Map(owners.map((o) => [o.id, o.name]));

  const expiring = projects.filter((p) => {
    const s = warrantyState(p.warrantyEnd);
    return s.key === "expiring" || s.key === "expired";
  }).length;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">维保管理 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{projects.length} 个项目</span></h1>
          <div className="page-sub">质保台账 · 临期/过保 {expiring} · 工单 {tickets.length} 条</div>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">质保台账</div></div>
            <div className="card-body" style={{ padding: 0 }}>
              <table className="data">
                <thead><tr><th style={{ width: 100 }}>编号</th><th>项目</th><th style={{ width: 96 }} className="col-num">质保到期</th><th style={{ width: 110 }}>状态</th></tr></thead>
                <tbody>
                  {projects.map((p) => {
                    const s = warrantyState(p.warrantyEnd);
                    return (
                      <tr key={p.id}>
                        <td className="mono">{p.code}</td>
                        <td>{p.name}<div className="tiny dim">{p.warrantySla ?? "—"}</div></td>
                        <td className="col-num sm dim">{p.warrantyEnd ? fmtYMD(p.warrantyEnd) : "—"}</td>
                        <td><span className={`badge ${s.badge}`}>{s.label}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">维保工单</div><div className="right"><span className="tiny dim">{tickets.length} 条</span></div></div>
            <div className="card-body" style={{ padding: 0 }}>
              <table className="data">
                <thead><tr><th>工单</th><th style={{ width: 80 }}>状态</th><th style={{ width: 60 }}>负责人</th></tr></thead>
                <tbody>
                  {tickets.map((t) => {
                    const st = TICKET[t.status] ?? { label: t.status, badge: "badge-gray" };
                    return (
                      <tr key={t.id}>
                        <td>{t.title}<div className="tiny dim">{fmtYMD(t.openedAt)}</div></td>
                        <td><span className={`badge ${st.badge}`}>{st.label}</span></td>
                        <td className="sm">{t.ownerId ? ownerName.get(t.ownerId) ?? "—" : "—"}</td>
                      </tr>
                    );
                  })}
                  {tickets.length === 0 ? <tr><td colSpan={3} className="sm dim">暂无工单</td></tr> : null}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
