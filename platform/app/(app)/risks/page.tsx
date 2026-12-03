export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentProject } from "@/lib/data/work-packages";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { listRisks } from "@/lib/data/ledgers";
import { RISK_CATEGORY, RISK_LEVEL, RISK_STATUS } from "@/lib/domain/labels";
import { fmtMD } from "@/lib/format";

export default async function RisksPage() {
  const project = await currentProject();
  if (!project) return null;
  const viewer = await getSessionUser();
  const membership = viewer ? await projectRole(viewer.id, project.id) : null;
  const canCreate = Boolean(membership && can(membership.role, "risk.manage", { isAdmin: viewer?.isAdmin }));
  const rows = await listRisks(project.id);
  const open = rows.filter((r) => !["closed", "mitigated"].includes(r.status)).length;

  // 3×3 矩阵计数（仅风险，问题无概率）
  const matrix: number[][] = Array.from({ length: 3 }, () => Array(3).fill(0));
  for (const r of rows) {
    if (r.category !== "risk" || !r.probability || !r.impact) continue;
    matrix[3 - r.probability][r.impact - 1] += 1;
  }

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">风险登记 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{rows.length} 条</span></h1>
          <div className="page-sub">未关闭 {open} · 风险 {rows.filter((r) => r.category === "risk").length} / 问题 {rows.filter((r) => r.category === "issue").length} · 等级由概率 × 影响建议</div>
        </div>
        <div className="page-actions">{canCreate ? <Link className="btn btn-primary btn-sm" href="/risks/new">登记风险</Link> : null}</div>
      </div>

      <div className="split">
        <div className="stack">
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
                  {rows.map((r) => {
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
        </div>
        <div className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">概率 × 影响</div><div className="right"><span className="tiny dim">{rows.length} 条落位</span></div></div>
            <div className="card-body">
              <div style={{ display: "grid", gridTemplateColumns: "24px repeat(3, 1fr)", gap: 4 }}>
                {[3, 2, 1].map((p) => (
                  <div key={p} style={{ display: "contents" }}>
                    <span className="tiny dim" style={{ display: "grid", placeItems: "center" }}>{p}</span>
                    {[1, 2, 3].map((i) => {
                      const n = matrix[3 - p][i - 1];
                      const heat = p * i >= 6 ? "color-mix(in srgb, var(--red) 16%, var(--paper))" : p * i >= 3 ? "color-mix(in srgb, var(--amber) 16%, var(--paper))" : "color-mix(in srgb, var(--brand) 8%, var(--paper))";
                      return (
                        <div key={i} style={{ height: 46, borderRadius: 4, background: heat, display: "grid", placeItems: "center", fontSize: 12, color: "var(--text-2)" }}>
                          {n || ""}
                        </div>
                      );
                    })}
                  </div>
                ))}
                <span />
                {["低", "中", "高"].map((t) => <span key={t} className="tiny dim" style={{ textAlign: "center" }}>{t}</span>)}
              </div>
              <div className="tiny dim" style={{ marginTop: 8 }}>纵轴概率、横轴影响；问题无概率，按影响定级。</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
