export const dynamic = "force-dynamic";

import { prisma } from "@/lib/db";
import { warrantyState } from "@/lib/data/portfolio";
import { getSessionUser } from "@/lib/auth";
import { scopedProjectIds } from "@/lib/data/scope";
import { fmtYMD } from "@/lib/format";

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

  const expiring = projects.filter((p) => {
    const s = warrantyState(p.warrantyEnd);
    return s.key === "expiring" || s.key === "expired";
  }).length;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">维保管理 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{projects.length} 个项目</span></h1>
          <div className="page-sub">质保台账 · 临期/过保 {expiring} 个 · 状态由质保到期日推导</div>
        </div>
      </div>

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
              {projects.length === 0 ? <tr><td colSpan={4} className="sm dim">你参与的项目暂无质保信息</td></tr> : null}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
