export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentProject } from "@/lib/data/work-packages";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { listReqbugs } from "@/lib/data/ledgers";
import { REQBUG_STATUS } from "@/lib/domain/labels";
import { fmtYMD } from "@/lib/format";
import { ExportMenu } from "@/components/export-menu";
import { PrintButton } from "@/components/print-button";

const LEVEL: Record<string, { label: string; badge: string }> = {
  high: { label: "高", badge: "badge-amber" },
  medium: { label: "中", badge: "badge-gray" },
  low: { label: "低", badge: "badge-outline" },
  critical: { label: "严重", badge: "badge-red" },
  normal: { label: "一般", badge: "badge-gray" },
  minor: { label: "轻微", badge: "badge-outline" },
};

export default async function ReqbugPage({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  const sp = await searchParams;
  const project = await currentProject();
  if (!project) return null;
  const viewer = await getSessionUser();
  const membership = viewer ? await projectRole(viewer.id, project.id) : null;
  const canCreate = Boolean(membership && can(membership.role, "reqbug.manage", { isAdmin: viewer?.isAdmin }));
  const all = await listReqbugs(project.id);
  const rows = sp.kind ? all.filter((r) => r.kind === sp.kind) : all;
  const reqCount = all.filter((r) => r.kind === "requirement").length;
  const bugCount = all.length - reqCount;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">需求登记 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{all.length} 条</span></h1>
          <div className="page-sub">需求 {reqCount} · 缺陷 {bugCount} · 关闭需版本与结论（仅项目经理）</div>
        </div>
        <div className="page-actions">{canCreate ? <Link className="btn btn-primary btn-sm" href="/reqbug/new">登记需求/缺陷</Link> : null}<PrintButton />
          <ExportMenu type="reqbug" /></div>
      </div>

      <div className="toolbar" style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <Link className={`chip${!sp.kind ? " is-on" : ""}`} href="/reqbug">全部 {all.length}</Link>
        <Link className={`chip${sp.kind === "requirement" ? " is-on" : ""}`} href="/reqbug?kind=requirement">需求 {reqCount}</Link>
        <Link className={`chip${sp.kind === "bug" ? " is-on" : ""}`} href="/reqbug?kind=bug">缺陷 {bugCount}</Link>
      </div>

      <div className="table-card">
        <table className="data">
          <thead>
            <tr>
              <th style={{ width: 84 }}>编号</th>
              <th>标题与模块</th>
              <th style={{ width: 56 }}>类型</th>
              <th style={{ width: 60 }}>级别</th>
              <th style={{ width: 84 }}>状态</th>
              <th style={{ width: 64 }}>版本</th>
              <th style={{ width: 90 }} className="col-num">期望日期</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const st = REQBUG_STATUS[r.status] ?? { label: r.status, badge: "badge-gray" };
              const lvKey = r.kind === "requirement" ? r.priority ?? "" : r.severity ?? "";
              const lv = LEVEL[lvKey] ?? { label: lvKey || "—", badge: "badge-outline" };
              return (
                <tr key={r.id}>
                  <td className="mono"><Link href={`/reqbug/${r.id}`}>{r.code}</Link></td>
                  <td>
                    <Link href={`/reqbug/${r.id}`} className="strong">{r.title}</Link>
                    <div className="tiny dim">{r.module}</div>
                  </td>
                  <td><span className={`badge ${r.kind === "requirement" ? "badge-blue" : "badge-violet"}`}>{r.kind === "requirement" ? "需求" : "缺陷"}</span></td>
                  <td><span className={`badge ${lv.badge}`}>{lv.label}</span></td>
                  <td><span className={`badge ${st.badge}`}>{st.label}</span></td>
                  <td className="sm mono dim">{r.version ?? "—"}</td>
                  <td className="col-num sm dim">{r.expectAt ? fmtYMD(r.expectAt) : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
