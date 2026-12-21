export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentProject } from "@/lib/data/work-packages";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { getVulnTrend, listVulns } from "@/lib/data/ledgers";
import { VULN_LEVEL, VULN_STATUS } from "@/lib/domain/labels";
import { fmtMD } from "@/lib/format";
import { ExportMenu } from "@/components/export-menu";
import { PrintButton } from "@/components/print-button";
import { TrendChart } from "@/components/trend-chart";

export default async function VulnsPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const sp = await searchParams;
  const view = sp.view === "trend" ? "trend" : "list";
  const project = await currentProject();
  if (!project) return null;
  const viewer = await getSessionUser();
  const membership = viewer ? await projectRole(viewer.id, project.id) : null;
  const canCreate = Boolean(membership && can(membership.role, "vuln.manage", { isAdmin: viewer?.isAdmin }));
  const rows = await listVulns(project.id);
  const trend = view === "trend" ? await getVulnTrend(project.id) : null;
  const open = rows.filter((r) => !["closed", "accepted"].includes(r.status)).length;
  const overdue = rows.filter((r) => new Date(r.dueAt) < new Date() && !["closed", "accepted"].includes(r.status)).length;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">漏洞登记 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{rows.length} 条</span></h1>
          <div className="page-sub">未关闭 {open} · 逾期 {overdue} · 关闭需复测结论</div>
        </div>
        <div className="page-actions">
          <div className="seg">
            <Link className={`seg-item${view === "list" ? " is-on" : ""}`} href="/vulns">列表</Link>
            <Link className={`seg-item${view === "trend" ? " is-on" : ""}`} href="/vulns?view=trend">趋势</Link>
          </div>
          {canCreate ? <Link className="btn btn-primary btn-sm" href="/vulns/new">登记漏洞</Link> : null}
          <PrintButton />
          <ExportMenu type="vuln" />
        </div>
      </div>
      {view === "trend" && trend ? (
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <div className="card-title">近 6 个月漏洞趋势</div>
              <div className="right"><span className="tiny dim">共 {trend.total} 条 · 新增 vs 关闭（柱）· 累计未关闭（线）</span></div>
            </div>
            <div className="card-body">
              <TrendChart labels={trend.labels} opened={trend.opened} closed={trend.closed} openTotal={trend.openTotal} />
              <div className="tiny dim" style={{ marginTop: 8 }}>
                关闭时间为近似值（历史数据用整改期限回填），新关闭记录使用实际关闭时间。
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><div className="card-title">月度明细</div></div>
            <div className="card-body" style={{ padding: 0 }}>
              <table className="data">
                <thead><tr><th>月份</th><th className="col-num">新增</th><th className="col-num">关闭</th><th className="col-num">累计未关闭</th></tr></thead>
                <tbody>
                  {trend.labels.map((l, i) => (
                    <tr key={l}>
                      <td className="sm">{l}</td>
                      <td className="col-num sm">{trend.opened[i]}</td>
                      <td className="col-num sm">{trend.closed[i]}</td>
                      <td className="col-num sm">{trend.openTotal[i]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          <table className="data">
            <thead>
              <tr>
                <th style={{ width: 80 }}>编号</th>
                <th>漏洞</th>
                <th style={{ width: 64 }}>等级</th>
                <th style={{ width: 80 }}>状态</th>
                <th style={{ width: 84 }}>发现</th>
                <th style={{ width: 84 }}>期限</th>
                <th className="col-num" style={{ width: 60 }}>CVSS</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => {
                const lv = VULN_LEVEL[v.level] ?? { label: v.level, badge: "badge-gray" };
                const st = VULN_STATUS[v.status] ?? { label: v.status, badge: "badge-gray" };
                return (
                  <tr key={v.id}>
                    <td className="mono"><Link href={`/vulns/${v.id}`}>{v.code}</Link></td>
                    <td><Link href={`/vulns/${v.id}`} className="strong">{v.title}</Link><div className="tiny dim">{v.asset}</div></td>
                    <td><span className={`badge ${lv.badge}`}>{lv.label}</span></td>
                    <td><span className={`badge ${st.badge}`}>{st.label}</span></td>
                    <td className="sm dim">{fmtMD(v.foundAt)}</td>
                    <td className="sm dim">{fmtMD(v.dueAt)}</td>
                    <td className="col-num sm">{v.cvss ?? "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
}
