export const dynamic = "force-dynamic";

import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { scopedProjectIds } from "@/lib/data/scope";
import { weeklySummary } from "@/lib/data/weekly-summary";
import { fmtMD, fmtDT } from "@/lib/format";
import { prisma } from "@/lib/db";
import { ExportPdf } from "@/components/export-pdf";
import { OpenWeekly } from "./open-weekly";

const HEALTH: Record<string, { label: string; badge: string }> = {
  normal: { label: "正常", badge: "badge-green" },
  at_risk: { label: "有风险", badge: "badge-amber" },
  critical: { label: "严重", badge: "badge-red" },
};

const LEVEL: Record<string, string> = { severe: "严重", high: "高", mid: "中", low: "低" };

const stripImages = (text: string) => text.replace(/!\[[^\]]*\]\([^)]*\)/g, "[图片]");

function weekNumber(d: Date) {
  const target = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  return Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

export default async function WeeklyAllPage() {
  const user = await getSessionUser();
  if (!user) return null;
  const projectIds = await scopedProjectIds(user.id, user.isAdmin);
  const rows = await weeklySummary(projectIds);

  const [riskTop, blockedTop] = await Promise.all([
    prisma.riskDetail.findMany({
      where: { wp: { projectId: { in: projectIds }, deletedAt: null }, status: { notIn: ["closed", "mitigated"] } },
      orderBy: [{ dueDate: "asc" }],
      take: 6,
      select: { id: true, level: true, category: true, response: true, dueDate: true, wp: { select: { code: true, subject: true, project: { select: { name: true } } } } },
    }),
    prisma.workPackage.findMany({
      where: { projectId: { in: projectIds }, deletedAt: null, code: { startsWith: "WP-" }, status: { code: "blocked" } },
      orderBy: { dueDate: "asc" },
      take: 8,
      select: { id: true, code: true, subject: true, dueDate: true, project: { select: { name: true } }, assignee: { select: { user: { select: { name: true } } } } },
    }),
  ]);

  const specialCodes = [...new Set([
    ...riskTop.map((r) => r.wp.code),
    ...blockedTop.map((w) => w.code),
    ...rows.flatMap((r) => r.dueNextWeekItems.map((x) => x.code)),
  ])];
  const specialNotes = specialCodes.length
    ? await prisma.comment.findMany({
        where: { wp: { projectId: { in: projectIds }, deletedAt: null, code: { in: specialCodes } } },
        orderBy: { createdAt: "asc" },
        take: 500,
        select: { id: true, body: true, wp: { select: { code: true } } },
      })
    : [];
  const notesByCode = new Map<string, { id: number; body: string }[]>();
  for (const n of specialNotes) {
    const code = n.wp?.code;
    if (!code) continue;
    const arr = notesByCode.get(code) ?? [];
    arr.push({ id: n.id, body: n.body });
    notesByCode.set(code, arr);
  }
  const noteQuotes = (code: string) => (notesByCode.get(code) ?? []).map((n) => (
    <blockquote key={n.id} className="report-quote">“{stripImages(n.body)}”</blockquote>
  ));

  const today = new Date();
  const weekStart = new Date(today.getTime() - ((today.getDay() + 6) % 7) * 86400_000);
  const withWps = rows.filter((r) => r.total > 0).length;
  const sumTotal = rows.reduce((n, r) => n + r.total, 0);
  const sumDone = rows.reduce((n, r) => n + r.done, 0);
  const overallPercent = sumTotal ? Math.round((sumDone / sumTotal) * 100) : 0;
  const totalDone = rows.reduce((n, r) => n + r.doneThisWeek.length, 0);
  const totalOverdue = rows.reduce((n, r) => n + r.overdue, 0);
  const blockedProjects = rows.filter((r) => r.blocked > 0).length;
  const riskCount = rows.reduce((n, r) => n + r.risks, 0);

  const attention = rows.filter((r) => r.total > 0 && (r.health !== "normal" || r.overdue > 0)).slice(0, 3);
  const summary = `本周期覆盖 ${rows.length} 个项目（${withWps} 个有工作包），共完成工作包 ${totalDone} 项，整体完成率 ${overallPercent}%，逾期 ${totalOverdue} 项，未关闭风险 ${riskCount} 项，${blockedProjects} 个项目存在阻塞。${attention.length ? `建议重点关注：${attention.map((r) => r.name).join("、")}。` : "各项目进度平稳。"}`;

  const activity = rows.filter((r) => r.total > 0 && (r.doneThisWeek.length > 0 || r.notes.length > 0));
  const projectsWithNext = rows.filter((r) => r.dueNextWeekItems.length > 0);
  const totalNext = rows.reduce((n, r) => n + r.dueNextWeekItems.length, 0);

  return (
    <div className="report-page">
      <header className="report-head">
        <div>
          <div className="report-kicker">项目群周报 · 第 {weekNumber(weekStart)} 周</div>
          <h1 className="page-title report-title">项目周报汇总</h1>
          <div className="report-meta">
            {fmtMD(weekStart)} — {fmtMD(new Date(weekStart.getTime() + 6 * 86400_000))}
            <span>·</span>{rows.length} 个项目
            <span>·</span>编制 {user.name}
            <span>·</span>生成于 {fmtDT(new Date())}
          </div>
        </div>
        <div className="report-actions">
          <ExportPdf target=".report-page" blocks=":scope > .report-head, :scope > .report-summary, :scope > .report-section, :scope > .report-two-col > .report-section, :scope > .report-foot" filename={`weekly-summary-${new Date().toISOString().slice(0, 10)}.pdf`} />
          <Link className="btn btn-ghost btn-sm" href="/weekly">当前项目周报</Link>
        </div>
      </header>

      <section className="report-summary">
        <div className="report-summary-label">本周摘要</div>
        <p>{summary}</p>
        <div className="report-stats">
          <div><b>{overallPercent}%</b><span>整体完成率</span></div>
          <div><b>{totalDone}</b><span>本周完成</span></div>
          <div><b className={totalOverdue ? "is-red" : ""}>{totalOverdue}</b><span>逾期事项</span></div>
          <div><b className={riskCount ? "is-amber" : ""}>{riskCount}</b><span>未关闭风险</span></div>
          <div><b>{blockedProjects}</b><span>阻塞项目</span></div>
        </div>
      </section>

      <section className="report-section">
        <div className="report-h-row"><span className="report-num">01</span><h2 className="report-h">项目进展</h2></div>
        <div className="report-table-wrap">
          <table className="data report-table">
            <thead>
              <tr>
                <th>项目</th>
                <th style={{ width: 64 }}>健康</th>
                <th style={{ width: 150 }}>完成率</th>
                <th style={{ width: 64 }} className="col-num">本周完成</th>
                <th style={{ width: 56 }} className="col-num">逾期</th>
                <th style={{ width: 56 }} className="col-num">风险</th>
                <th style={{ width: 64 }} className="col-num">下周到期</th>
                <th style={{ width: 78 }}></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const h = HEALTH[r.health] ?? { label: r.health, badge: "badge-gray" };
                const empty = r.total === 0;
                return (
                  <tr key={r.id} className={empty ? "is-empty" : ""}>
                    <td>
                      <div className="sm strong">{r.name}</div>
                      <div className="tiny dim"><span className="mono">{r.code}</span> · {r.done}/{r.total} 个工作包{empty ? " · 暂无工作包" : ""}</div>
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
                    <td className="no-print"><OpenWeekly projectId={r.id} name={r.name} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="report-section">
        <div className="report-h-row"><span className="report-num">02</span><h2 className="report-h">本周关键进展</h2></div>
        {activity.length === 0 ? <p className="report-empty">本周期暂无完成项与进展备注。</p> : activity.map((r) => {
          const doneByCode = new Map(r.doneThisWeek.map((x) => [x.code, x]));
          const noteGroups = new Map<string, (typeof r.notes)>();
          for (const n of r.notes) {
            const arr = noteGroups.get(n.wpCode) ?? [];
            arr.push(n);
            noteGroups.set(n.wpCode, arr);
          }
          const codes = [
            ...r.doneThisWeek.map((x) => x.code),
            ...[...noteGroups.keys()].filter((code) => !doneByCode.has(code)),
          ];

          return (
            <div key={r.id} className="report-project">
              <div className="report-project-name">{r.name}<span className="tiny dim mono">{r.code}</span></div>
              <ul className="report-list report-progress-list">
                {codes.map((code) => {
                  const done = doneByCode.get(code);
                  const notes = noteGroups.get(code) ?? [];
                  const sample = done ?? notes[0];
                  if (!sample) return null;
                  const subject = done?.subject ?? notes[0]?.wpSubject ?? "—";
                  const parentCode = done?.parentCode ?? notes[0]?.parentCode ?? null;
                  const owner = done?.owner ?? notes[0]?.owner ?? null;
                  const completedAt = done?.completedAt ?? notes[0]?.completedAt ?? null;
                  const statusName = notes[0]?.statusName ?? "—";
                  return (
                    <li key={code}>
                      <div className="report-item-main">
                        <span className="mono tiny dim">{parentCode ? `${parentCode} › ` : ""}{code}</span> {subject}
                      </div>
                      <div className="report-item-meta">
                        负责人 {owner ?? "—"} · {done ? "完成于" : completedAt ? "完成于" : "未完成"} {completedAt ? fmtMD(completedAt) : ""}
                        {!done && !completedAt ? ` · 当前状态 ${statusName}` : ""}
                      </div>
                      {notes.map((n) => (
                        <blockquote key={n.createdAt.toISOString()} className="report-quote">
                          “{stripImages(n.body)}”
                        </blockquote>
                      ))}
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </section>

      <div className="report-two-col">
        <section className="report-section">
          <div className="report-h-row"><span className="report-num">03</span><h2 className="report-h">风险与问题</h2></div>
          {riskTop.length === 0 ? <p className="report-empty">暂无未关闭风险与问题。</p> : (
            <ol className="report-risks">
              {riskTop.map((r, i) => (
                <li key={r.id}>
                  <div className="report-risk-title">
                    <span className="report-risk-index">{String(i + 1).padStart(2, "0")}</span>
                    <span>{r.wp.subject}</span>
                    <span className={`badge ${r.level === "severe" ? "badge-red" : r.level === "high" ? "badge-amber" : "badge-outline"}`}>{r.category === "issue" ? "问题" : "风险"} · {LEVEL[r.level] ?? r.level}</span>
                  </div>
                  <div className="tiny dim">{r.wp.project.name}{r.dueDate ? ` · 应对截止 ${fmtMD(r.dueDate)}` : ""}{r.response ? ` · 措施：${r.response}` : ""}</div>
                  {noteQuotes(r.wp.code)}
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="report-section">
          <div className="report-h-row"><span className="report-num">04</span><h2 className="report-h">需要支持</h2></div>
          {blockedTop.length === 0 ? <p className="report-empty">暂无阻塞事项。</p> : (
            <ul className="report-list">
              {blockedTop.map((w) => (
                <li key={w.id}>
                  {w.subject}<span className="tiny dim"> · {w.project.name}{w.assignee?.user.name ? ` · ${w.assignee.user.name}` : ""}</span>
                  {noteQuotes(w.code)}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="report-section">
        <div className="report-h-row"><span className="report-num">05</span><h2 className="report-h">下周重点（全部未完成，共 {totalNext} 项）</h2></div>
        {projectsWithNext.length === 0 ? <p className="report-empty">当前没有未完成的工作包。</p> : projectsWithNext.map((r) => (
          <div key={r.id} className="report-next">
            <div className="report-next-name">{r.name}</div>
            <ul className="report-list">
              {r.dueNextWeekItems.map((x) => (
                <li key={x.code}>
                  <span className="mono tiny dim">{x.parentCode ? `${x.parentCode} › ` : ""}{x.code}</span> {x.subject}
                  <span className="tiny dim"> · {x.dueDate ? fmtMD(x.dueDate) : "未排期"}</span>
                  {x.timing === "carried" ? <span className="badge badge-amber" style={{ marginLeft: 6 }}>结转</span> : null}
                  {x.timing === "later" ? <span className="badge badge-outline" style={{ marginLeft: 6 }}>后续</span> : null}
                  {x.timing === "unscheduled" ? <span className="badge badge-gray" style={{ marginLeft: 6 }}>未排期</span> : null}
                  {noteQuotes(x.code)}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>


    </div>
  );
}
