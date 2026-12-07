export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentProject } from "@/lib/data/work-packages";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { listRisks } from "@/lib/data/ledgers";
import { RISK_CATEGORY, RISK_LEVEL, RISK_STATUS } from "@/lib/domain/labels";
import { fmtMD } from "@/lib/format";

export default async function RisksPage({ searchParams }: { searchParams: Promise<{ view?: string; prob?: string; impact?: string }> }) {
  const sp = await searchParams;
  const view = sp.view === "matrix" ? "matrix" : "list";
  const probFilter = sp.prob ? Number(sp.prob) : null;
  const impactFilter = sp.impact ? Number(sp.impact) : null;

  const project = await currentProject();
  if (!project) return null;
  const viewer = await getSessionUser();
  const membership = viewer ? await projectRole(viewer.id, project.id) : null;
  const canCreate = Boolean(membership && can(membership.role, "risk.manage", { isAdmin: viewer?.isAdmin }));
  const allRows = await listRisks(project.id);
  const rows = allRows.filter((r) => {
    if (probFilter !== null && r.probability !== probFilter) return false;
    if (impactFilter !== null && r.impact !== impactFilter) return false;
    return true;
  });
  const open = rows.filter((r) => !["closed", "mitigated"].includes(r.status)).length;

  // 5×5 矩阵计数（概率/影响各 1-5；0 或空视为未定级）
  const matrix: number[][] = Array.from({ length: 5 }, () => Array(5).fill(0));
  let unrated = 0;
  for (const r of allRows) {
    const p = r.probability ?? 0;
    const i = r.impact ?? 0;
    if (p < 1 || p > 5 || i < 1 || i > 5) { unrated += 1; continue; }
    matrix[5 - p][i - 1] += 1;
  }

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">风险登记 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{rows.length} 条</span></h1>
          <div className="page-sub">未关闭 {open} · 风险 {rows.filter((r) => r.category === "risk").length} / 问题 {rows.filter((r) => r.category === "issue").length} · 等级由概率 × 影响建议</div>
        </div>
        <div className="page-actions">
          <div className="seg">
            <Link className={`seg-item${view === "list" ? " is-on" : ""}`} href="/risks">列表</Link>
            <Link className={`seg-item${view === "matrix" ? " is-on" : ""}`} href="/risks?view=matrix">矩阵</Link>
          </div>
          {canCreate ? <Link className="btn btn-primary btn-sm" href="/risks/new">登记风险</Link> : null}
        </div>
      </div>

      {view === "matrix" ? (
        <div className="stack">
          <div className="card">
            <div className="card-head">
              <div className="card-title">风险矩阵（概率 × 影响）</div>
              <div className="right">
                <span className="tiny dim">共 {allRows.length} 条 · 未定级 {unrated} 条 · 点击格子筛选</span>
              </div>
            </div>
            <div className="card-body">
              <div className="matrix-wrap">
                <div className="matrix-y">概率 ↑</div>
                <div className="matrix">
                  {[5, 4, 3, 2, 1].map((p) => (
                    <div key={p} className="matrix-row">
                      <span className="matrix-label">{p}</span>
                      {[1, 2, 3, 4, 5].map((i) => {
                        const n = matrix[5 - p][i - 1];
                        const score = p * i;
                        const level = score >= 15 ? "high" : score >= 8 ? "mid" : "low";
                        const isOn = probFilter === p && impactFilter === i;
                        return (
                          <Link
                            key={i}
                            href={`/risks?view=matrix&prob=${p}&impact=${i}`}
                            className={`matrix-cell is-${level}${isOn ? " is-on" : ""}`}
                            aria-label={`概率 ${p} 影响 ${i}：${n} 条`}
                          >
                            {n > 0 ? <b>{n}</b> : <span className="dim">·</span>}
                          </Link>
                        );
                      })}
                    </div>
                  ))}
                  <div className="matrix-row">
                    <span className="matrix-label" />
                    {[1, 2, 3, 4, 5].map((i) => <span key={i} className="matrix-label">{i}</span>)}
                  </div>
                </div>
              </div>
              <div className="tiny dim" style={{ marginTop: 8 }}>纵轴概率（1-5）、横轴影响（1-5）；红≥15、橙 8-14、绿≤7（概率 × 影响）。</div>
            </div>
          </div>

          {probFilter !== null || impactFilter !== null ? (
            <div className="card">
              <div className="card-head">
                <div className="card-title">概率 {probFilter ?? "—"} × 影响 {impactFilter ?? "—"}：{rows.length} 条</div>
                <div className="right"><Link className="btn btn-ghost btn-sm" href="/risks?view=matrix">清除筛选</Link></div>
              </div>
              <div className="card-body" style={{ padding: 0 }}>
                <table className="data">
                  <thead><tr><th style={{ width: 80 }}>编号</th><th>标题</th><th style={{ width: 56 }}>类型</th><th style={{ width: 64 }}>等级</th><th style={{ width: 80 }}>状态</th><th style={{ width: 96 }} className="col-num">应对截止</th></tr></thead>
                  <tbody>
                    {rows.length === 0 ? <tr><td colSpan={6} className="sm dim">该格暂无风险</td></tr> : rows.map((r) => {
                      const lv = RISK_LEVEL[r.level] ?? { label: r.level, badge: "badge-gray" };
                      const st = RISK_STATUS[r.status] ?? { label: r.status, badge: "badge-gray" };
                      return (
                        <tr key={r.id}>
                          <td className="mono"><Link href={`/risks/${r.id}`}>{r.category === "risk" ? "R" : "I"}-{String(r.id).padStart(2, "0")}</Link></td>
                          <td><Link href={`/risks/${r.id}`} className="strong">{r.wp.subject}</Link></td>
                          <td><span className={`badge ${r.category === "risk" ? "badge-amber" : "badge-outline"}`}>{RISK_CATEGORY[r.category]}</span></td>
                          <td><span className={`badge ${lv.badge}`}>{lv.label}</span></td>
                          <td><span className={`badge ${st.badge}`}>{st.label}</span></td>
                          <td className="col-num sm">{r.dueDate ? fmtMD(r.dueDate) : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}

          {unrated > 0 ? (
            <div className="card">
              <div className="card-head"><div className="card-title">未定级</div><div className="right"><span className="tiny dim">{unrated} 条（概率或影响为空）</span></div></div>
              <div className="card-body" style={{ padding: 0 }}>
                <table className="data">
                  <thead><tr><th style={{ width: 80 }}>编号</th><th>标题</th><th style={{ width: 56 }}>类型</th><th style={{ width: 80 }}>状态</th></tr></thead>
                  <tbody>
                    {allRows.filter((r) => (r.probability ?? 0) < 1 || (r.impact ?? 0) < 1).map((r) => {
                      const st = RISK_STATUS[r.status] ?? { label: r.status, badge: "badge-gray" };
                      return (
                        <tr key={r.id}>
                          <td className="mono"><Link href={`/risks/${r.id}`}>{r.category === "risk" ? "R" : "I"}-{String(r.id).padStart(2, "0")}</Link></td>
                          <td><Link href={`/risks/${r.id}`} className="strong">{r.wp.subject}</Link></td>
                          <td><span className="badge badge-outline">{RISK_CATEGORY[r.category]}</span></td>
                          <td><span className={`badge ${st.badge}`}>{st.label}</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>
      ) : (
        <div className="card">
          <div className="card-body" style={{ padding: 0 }}>
            <table className="data">
              <thead>
                <tr>
                  <th style={{ width: 80 }}>编号</th>
                  <th>标题</th>
                  <th style={{ width: 56 }}>类型</th>
                  <th style={{ width: 48 }} className="col-num">概率</th>
                  <th style={{ width: 48 }} className="col-num">影响</th>
                  <th style={{ width: 64 }}>等级</th>
                  <th style={{ width: 80 }}>状态</th>
                  <th style={{ width: 84 }} className="col-num">应对截止</th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr><td colSpan={8} className="sm dim">没有匹配的风险；到「矩阵」里按格筛选试试。</td></tr>
                ) : rows.map((r) => {
                  const lv = RISK_LEVEL[r.level] ?? { label: r.level, badge: "badge-gray" };
                  const st = RISK_STATUS[r.status] ?? { label: r.status, badge: "badge-gray" };
                  return (
                    <tr key={r.id}>
                      <td className="mono"><Link href={`/risks/${r.id}`}>{r.category === "risk" ? "R" : "I"}-{String(r.id).padStart(2, "0")}</Link></td>
                      <td>
                        <Link href={`/risks/${r.id}`} className="strong">{r.wp.subject}</Link>
                        <div className="tiny dim">{r.response ?? "—"}</div>
                      </td>
                      <td><span className={`badge ${r.category === "risk" ? "badge-amber" : "badge-outline"}`}>{RISK_CATEGORY[r.category]}</span></td>
                      <td className="col-num sm">{r.probability ?? "—"}</td>
                      <td className="col-num sm">{r.impact ?? "—"}</td>
                      <td><span className={`badge ${lv.badge}`}>{lv.label}</span></td>
                      <td><span className={`badge ${st.badge}`}>{st.label}</span></td>
                      <td className="col-num sm">{r.dueDate ? fmtMD(r.dueDate) : "—"}</td>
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
