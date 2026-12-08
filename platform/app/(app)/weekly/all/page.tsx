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
const brief = (text: string, n = 70) => {
  const t = stripImages(text).replace(/\s+/g, " ").trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
};

export default async function WeeklyAllPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const projectIds = await scopedProjectIds(user.id, user.isAdmin);
  const rows = await weeklySummary(projectIds);

  const [riskTop, blockedTop, overdueTop] = await Promise.all([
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
    prisma.workPackage.findMany({
      where: { projectId: { in: projectIds }, deletedAt: null, code: { startsWith: "WP-" }, dueDate: { lt: new Date() }, status: { code: { not: "done" } } },
      orderBy: { dueDate: "asc" },
      take: 8,
      select: { id: true, code: true, subject: true, dueDate: true, project: { select: { name: true } }, assignee: { select: { user: { select: { name: true } } } } },
    }),
  ]);

  const today = new Date();
  const weekStart = new Date(today.getTime() - ((today.getDay() + 6) % 7) * 86400_000);
  const withWps = rows.filter((r) => r.total > 0).length;
  const sumTotal = rows.reduce((n, r) => n + r.total, 0);
  const sumDone = rows.reduce((n, r) => n + r.done, 0);
  const overallPercent = sumTotal ? Math.round((sumDone / sumTotal) * 100) : 0;
  const totalDone = rows.reduce((n, r) => n + r.doneThisWeek.length, 0);
  const totalOverdue = rows.reduce((n, r) => n + r.overdue, 0);
  const blockedProjects = rows.filter((r) => r.blocked > 0).length;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">周报汇总 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{rows.length} 个项目</span></h1>
          <div className="page-sub">全部项目 · 本周 {fmtMD(weekStart)} 起 · 有工作包的项目优先，其次按健康度与完成率</div>
        </div>
        <div className="page-actions">
          <PrintButton />
          <Link className="btn btn-ghost btn-sm" href="/weekly">当前项目周报</Link>
        </div>
      </div>

      <div className="kpi-grid-5 mb-3">
        <div className="card kpi"><div className="kpi-label">项目</div><div className="kpi-value"><b>{rows.length}</b><span>个</span></div></div>
        <div className="card kpi"><div className="kpi-label">整体完成率</div><div className="kpi-value"><b>{overallPercent}</b><span>%</span></div></div>
        <div className="card kpi"><div className="kpi-label">本周完成</div><div className="kpi-value"><b>{totalDone}</b><span>项</span></div></div>
        <div className="card kpi"><div className="kpi-label">逾期事项</div><div className="kpi-value"><b style={totalOverdue ? { color: "var(--red)" } : undefined}>{totalOverdue}</b><span>项</span></div></div>
        <div className="card kpi"><div className="kpi-label">有阻塞项目</div><div className="kpi-value"><b style={blockedProjects ? { color: "var(--amber)" } : undefined}>{blockedProjects}</b><span>个</span></div></div>
      </div>

      <section className="card">
        <div className="card-head">
          <div className="card-title">项目周报一览</div>
          <div className="right"><span className="tiny dim">{withWps} 个有工作包 · {rows.length - withWps} 个暂无</span></div>
        </div>
        <div className="card-body" style={{ padding: 0 }}>
          <div className="table-scroll">
            <table className="data weekly-table">
              <thead>
                <tr>
                  <th>项目</th>
                  <th style={{ width: 70 }}>健康</th>
                  <th style={{ width: 170 }}>完成率</th>
                  <th style={{ width: 72 }} className="col-num">本周完成</th>
                  <th style={{ width: 60 }} className="col-num">逾期</th>
                  <th style={{ width: 70 }} className="col-num">风险</th>
                  <th style={{ width: 72 }} className="col-num">下周到期</th>
                  <th>最新进展</th>
                  <th style={{ width: 96 }}></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const h = HEALTH[r.health] ?? { label: r.health, badge: "badge-gray" };
                  const empty = r.total === 0;
                  const lastNote = r.notes[r.notes.length - 1];
                  return (
                    <tr key={r.id} className={empty ? "is-empty" : ""}>
                      <td>
                        <div className="sm strong">{r.name}</div>
                        <div className="tiny dim"><span className="mono">{r.code}</span> · {r.done}/{r.total} 个工作包</div>
                      </td>
                      <td><span className={`badge ${h.badge}`}>{h.label}</span></td>
                      <td>
                        <div className="weekly-bar-row">
                          <div className="weekly-bar"><i style={{ width: `${r.percent}%` }} /></div>
                          <span className="tiny mono">{empty ? "—" : `${r.percent}%`}</span>
                        </div>
                      </td>
                      <td className="col-num sm">{empty ? "—" : r.doneThisWeek.length}</td>
                      <td className="col-num sm" style={r.overdue ? { color: "var(--red)", fontWeight: 600 } : undefined}>{empty ? "—" : r.overdue}</td>
                      <td className="col-num sm" style={r.risks ? { color: "var(--amber)" } : undefined}>{empty ? "—" : r.risks}</td>
                      <td className="col-num sm">{empty ? "—" : r.dueNextWeek}</td>
                      <td className="sm dim weekly-note-cell">
                        {lastNote ? (
                          <>
                            <span className="mono tiny">{lastNote.wpCode}</span> {brief(lastNote.body, 56)}
                            <span className="tiny dim"> · {lastNote.authorName}</span>
                          </>
                        ) : empty ? "暂无工作包" : "本周暂无备注"}
                      </td>
                      <td><OpenWeekly projectId={r.id} name={r.name} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <div className="weekly-hero" style={{ marginTop: 14 }}>
        <section className="card weekly-watch">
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
        </section>

        <section className="card">
          <div className="card-head">
            <div className="card-title">跨项目逾期 Top {overdueTop.length}</div>
            <div className="right"><span className="tiny dim">按截止日升序</span></div>
          </div>
          <div className="card-body" style={{ padding: 0 }}>
            {overdueTop.length === 0 ? <div className="empty-state" style={{ padding: "20px 16px" }}><h3>暂无逾期工作包</h3></div> : (
              <table className="data">
                <thead><tr><th style={{ width: 84 }} className="col-num">截止</th><th>工作包</th><th style={{ width: 220 }}>项目</th><th style={{ width: 90 }}>负责人</th></tr></thead>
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
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
