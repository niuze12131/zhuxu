export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentProject } from "@/lib/data/work-packages";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { listDeliverables } from "@/lib/data/ledgers";
import { fmtYMD } from "@/lib/format";

const STATUS: Record<string, { label: string; badge: string }> = {
  pending: { label: "待提交", badge: "badge-gray" },
  submitted: { label: "待验收", badge: "badge-blue" },
  accepted: { label: "已验收", badge: "badge-green" },
  rejected: { label: "已驳回", badge: "badge-red" },
};
const KIND: Record<string, string> = { document: "文档", hardware: "硬件", acceptance: "验收" };

export default async function DeliverablesPage() {
  const project = await currentProject();
  if (!project) return null;
  const viewer = await getSessionUser();
  const membership = viewer ? await projectRole(viewer.id, project.id) : null;
  const canCreate = Boolean(membership && can(membership.role, "project.editInfo", { isAdmin: viewer?.isAdmin }));
  const rows = await listDeliverables(project.id);
  const pending = rows.filter((r) => r.status === "pending").length;
  const submitted = rows.filter((r) => r.status === "submitted").length;
  const accepted = rows.filter((r) => r.status === "accepted").length;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">交付物验收 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{rows.length} 项</span></h1>
          <div className="page-sub">待提交 {pending} · 待验收 {submitted} · 已验收 {accepted} · 验收通过自动写入质保期</div>
        </div>
        <div className="page-actions">{canCreate ? <Link className="btn btn-primary btn-sm" href="/deliverables/new">新增交付物</Link> : null}</div>
      </div>

      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          <table className="data">
            <thead>
              <tr>
                <th>交付物</th>
                <th style={{ width: 64 }}>类型</th>
                <th style={{ width: 120 }}>挂载工作包</th>
                <th style={{ width: 90 }}>应交付</th>
                <th style={{ width: 80 }}>状态</th>
                <th style={{ width: 90 }} className="col-num">验收日期</th>
                <th style={{ width: 64 }} className="col-num">材料</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((d) => {
                const st = STATUS[d.status] ?? { label: d.status, badge: "badge-gray" };
                return (
                  <tr key={d.id}>
                    <td>
                      <Link href={`/deliverables/${d.id}`} className="strong">{d.title}</Link>
                      {d.rejectReason ? <div className="tiny" style={{ color: "var(--red)" }}>驳回：{d.rejectReason}</div> : null}
                    </td>
                    <td><span className="badge badge-outline">{KIND[d.kind] ?? d.kind}</span></td>
                    <td className="sm mono dim">{d.workPackage.code}</td>
                    <td className="sm dim">{fmtYMD(d.plannedDate)}</td>
                    <td><span className={`badge ${st.badge}`}>{st.label}</span></td>
                    <td className="col-num sm">{d.acceptedAt ? fmtYMD(d.acceptedAt) : "—"}</td>
                    <td className="col-num sm">{d._count?.documents ?? 0}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
