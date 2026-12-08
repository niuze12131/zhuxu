export const dynamic = "force-dynamic";

import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { scopedProjectIds } from "@/lib/data/scope";
import { weeklySummary } from "@/lib/data/weekly-summary";
import { fmtMD } from "@/lib/format";
import { prisma } from "@/lib/db";
import { PrintButton } from "@/components/print-button";
import { OpenWeekly } from "./open-weekly";

const HEALTH: Record<string, { label: string; badge: string }> = {
  normal: { label: "正常", badge: "badge-green" },
  at_risk: { label: "有风险", badge: "badge-amber" },
  critical: { label: "严重", badge: "badge-red" },
};

const stripImages = (text: string) => text.replace(/!\[[^\]]*\]\([^)]*\)/g, "[图片]");
const brief = (text: string, n = 90) => {
  const t = stripImages(text).replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
};

export default async function WeeklyAllPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const projectIds = await scopedProjectIds(user.id, user.isAdmin);
  const rows = await weeklySummary(projectIds);
  const [riskTop, blockedTop] = await Promise.all([
    prisma.riskDetail.findMany({
      where: { wp: { projectId: { in: projectIds }, deletedAt: null }, status: { notIn: ["closed", "mitigated"] } },
      orderBy: [{ dueDate: "asc" }],
      take: 4,
      select: { id: true, level: true, category: true, wp: { select: { subject: true, project: { select: { name: true } } } } },
    }),
    prisma.workPackage.findMany({
      where: { projectId: { in: projectIds }, deletedAt: null, code: { startsWith: "WP-" }, status: { code: "blocked" } },
      orderBy: { dueDate: "asc" },
      take: 4,
      select: { id: true, subject: true, project: { select: { name: true } } },
    }),
  ]);

  const overdueTop = await prisma.workPackage.findMany({
    where: { projectId: { in: projectIds }, deletedAt: null, code: { startsWith: "WP-" }, dueDate: { lt: new Date() }, status: { code: { not: "done" } } },
    orderBy: { dueDate: "asc" },
    take: 8,
    select: { id: true, code: true, subject: true, dueDate: true, project: { select: { name: true } }, assignee: { select: { user: { select: { name: true } } } } },
  });

  const today = new Date();
  const weekStart = new Date(today.getTime() - ((today.getDay() + 6) % 7) * 86400_000);

  const totalDone = rows.reduce((n, r) => n + r.doneThisWeek.length, 0);
  const totalOverdue = rows.reduce((n, r) => n + r.overdue, 0);
  const blockedProjects = rows.filter((r) => r.blocked > 0).length;
  const notesCount = rows.reduce((n, r) => n + r.notes.length, 0);
  const activeRows = rows.filter((r) => r.total > 0);
  const emptyRows = rows.filter((r) => r.total === 0);
  const withWps = activeRows.length;
  const sumTotal = rows.reduce((n, r) => n + r.total, 0);
  const sumDone = rows.reduce((n, r) => n + r.done, 0);
  const overallPercent = sumTotal ? Math.round((sumDone / sumTotal) * 100) : 0;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">周报汇总 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{rows.length} 个项目</span></h1>
          <div className="page-sub">
            全部项目 · 本周 {fmtMD(weekStart)} 起 · 有工作包的优先，其次按健康度与完成率
          </div>
        </div>
        <div className="page-actions">
          <PrintButton />
          <Link className="btn btn-ghost btn-sm" href="/weekly">当前项目周报</Link>
        </div>
      </div>

      <div className="kpi-grid-5 mb-3">
        <div className="card kpi"><div className="kpi-label">有工作包的项目</div><div className="kpi-value"><b>{withWps}</b><span>个</span></div></div>
        <div className="card kpi"><div className="kpi-label">整体完成率</div><div className="kpi-value"><b>{overallPercent}</b><span>%</span></div></div>
        <div className="card kpi"><div className="kpi-label">本周完成</div><div className="kpi-value"><b>{totalDone}</b><span>项</span></div></div>
        <div className="card kpi"><div className="kpi-label">逾期事项</div><div className="kpi-value"><b style={totalOverdue ? { color: "var(--red)" } : undefined}>{totalOverdue}</b><span>项</span></div></div>
        <div className="card kpi"><div className="kpi-label">有阻塞项目</div><div className="kpi-value"><b style={blockedProjects ? { color: "var(--amber)" } : undefined}>{blockedProjects}</b><span>个</span></div></div>
      </div>

      {rows.length === 0 ? (
        <div className="empty-state"><h3>还没有项目</h3></div>
      ) : (
        <div className="weekly-hero">
        <div className="weekly-all-grid">
          {activeRows.map((r) => {
            const h = HEALTH[r.health] ?? { label: r.health, badge: "badge-gray" };
            return (
              <article key={r.id} className="card weekly-card">
                <div className="weekly-card-head">
                  <div style={{ minWidth: 0 }}>
                    <div className="weekly-card-name">{r.name}</div>
                    <div className="tiny dim"><span className="mono">{r.code}</span> · {r.done}/{r.total} 个工作包</div>
                  </div>
                  <span className={`badge ${h.badge}`}>{h.label}</span>
                </div>

                {r.total === 0 ? (
                  <div className="weekly-empty">该项目还没有工作包，周报暂无数据。</div>
                ) : (
                <>
                <div className="weekly-percent">
                  <div className="weekly-percent-num">{r.percent}<span>%</span></div>
                  <div className="weekly-percent-bar"><i style={{ width: `${r.percent}%` }} /></div>
                </div>

                <div className="weekly-stats">
                  <div><b>{r.doneThisWeek.length}</b><span>本周完成</span></div>
                  <div><b style={r.overdue ? { color: "var(--red)" } : undefined}>{r.overdue}</b><span>逾期</span></div>
                  <div><b style={r.risks ? { color: "var(--amber)" } : undefined}>{r.risks}</b><span>未关闭风险</span></div>
                  <div><b>{r.dueNextWeek}</b><span>下周到期</span></div>
                </div>

                <div className="weekly-lines">
                  <div className="weekly-line-label">本周完成</div>
                  {r.doneThisWeek.length === 0 ? <div className="tiny dim">本周暂无完成项</div> : (
                    <ul>
                      {r.doneThisWeek.slice(0, 3).map((x) => (
                        <li key={x.code}><span className="mono tiny dim">{x.parentCode ? `${x.parentCode} › ` : ""}{x.code}</span> {x.subject}</li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="weekly-lines">
                  <div className="weekly-line-label">最新进展</div>
                  {r.notes.length === 0 ? <div className="tiny dim">本周暂无进展备注</div> : (
                    <div className="weekly-note">
                      <div className="tiny dim">{r.notes[r.notes.length - 1].authorName} · <span className="mono">{r.notes[r.notes.length - 1].wpCode}</span></div>
                      <div className="tiny">{brief(r.notes[r.notes.length - 1].body)}</div>
                    </div>
                  )}
                </div>

                </>
                )}

                <div className="weekly-card-foot">
                  <OpenWeekly projectId={r.id} name={r.name} />
                </div>
              </article>
            );
          })}
        </div>

          <aside className="card weekly-watch">
            <div className="card-head"><div className="card-title">本周关注</div><div className="right"><span className="tiny dim">全部项目</span></div></div>
            <div className="card-body" style={{ display: "grid", gap: 12 }}>
              <div>
                <div className="weekly-line-label">未关闭风险 Top {riskTop.length}</div>
                {riskTop.length === 0 ? <div className="tiny dim">暂无未关闭风险</div> : riskTop.map((r) => (
                  <div key={r.id} className="weekly-watch-row">
                    <span className={`badge ${r.level === "severe" ? "badge-red" : r.level === "high" ? "badge-amber" : "badge-outline"}`}>{r.category === "issue" ? "问题" : "风险"}</span>
                    <div><div className="sm">{r.wp.subject}</div><div className="tiny dim">{r.wp.project.name}</div></div>
                  </div>
                ))}
              </div>
              <div>
                <div className="weekly-line-label">阻塞中 Top {blockedTop.length}</div>
                {blockedTop.length === 0 ? <div className="tiny dim">本周无阻塞事项</div> : blockedTop.map((w) => (
                  <div key={w.id} className="weekly-watch-row">
                    <span className="badge badge-red">阻塞</span>
                    <div><div className="sm">{w.subject}</div><div className="tiny dim">{w.project.name}</div></div>
                  </div>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}

      {overdueTop.length > 0 ? (
        <div className="card" style={{ marginTop: 14 }}>
          <div className="card-head">
            <div className="card-title">跨项目逾期 Top {overdueTop.length}</div>
            <div className="right"><span className="tiny dim">按截止日升序 · 全部项目</span></div>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            <table className="data">
              <thead><tr><th style={{ width: 90 }} className="col-num">截止</th><th>工作包</th><th style={{ width: 240 }}>项目</th><th style={{ width: 110 }}>负责人</th></tr></thead>
              <tbody>
                {overdueTop.map((w) => (
                  <tr key={w.id}>
                    <td className="col-num sm" style={{ color: "var(--red)" }}>{fmtMD(w.dueDate)}</td>
                    <td><Link href={`/work-packages/${w.id}`}>{w.subject}</Link> <span className="mono tiny dim">{w.code}</span></td>
                    <td className="sm dim">{w.project.name}</td>
                    <td className="sm dim">{w.assignee?.user.name ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      {emptyRows.length > 0 ? (
        <div className="card" style={{ marginTop: 14 }}>
          <div className="card-head">
            <div className="card-title">暂无工作包的项目</div>
            <div className="right"><span className="tiny dim">{emptyRows.length} 个 · 不计入完成率</span></div>
          </div>
          <div className="card-body">
            <div className="weekly-empty-list">
              {emptyRows.map((r) => <span key={r.id}>{r.name}<em className="mono">{r.code}</em></span>)}
            </div>
          </div>
        </div>
      ) : null}

      <p className="tiny dim mt-3">备注 {notesCount} 条 · 逾期口径与「到期提醒」一致；有工作包的项目在前，按健康度与完成率排序。</p>
    </div>
  );
}
