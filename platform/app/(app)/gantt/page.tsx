export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentProject } from "@/lib/data/work-packages";
import { dayIndex, ganttData } from "@/lib/data/gantt";
import { fmtMD } from "@/lib/format";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { prisma } from "@/lib/db";
import { SetBaselineButton } from "./set-baseline";
import { DraggableBar } from "./draggable-bar";

const KIND_COLOR: Record<string, string> = {
  phase: "var(--c-phase)", task: "var(--c-done)", milestone: "var(--c-milestone)",
  risk: "var(--c-milestone)", vuln: "var(--c-late)", req: "var(--c-info)", bug: "var(--c-violet)",
};

export default async function GanttPage({ searchParams }: { searchParams: Promise<{ scope?: string; all?: string }> }) {
  const sp = await searchParams;
  const scope: "wp" | "reg" | "delay" | "trend" = sp.scope === "reg" ? "reg" : sp.scope === "delay" ? "delay" : sp.scope === "trend" ? "trend" : "wp";
  const project = await currentProject();
  if (!project) return null;
  const { start, totalDays, rows, reg, months, todayLeft } = await ganttData(project.id);
  // 设基线：按 baseline.manage 判定（只读观察者不可）
  const user = await getSessionUser();
  const membership = user ? await projectRole(user.id, project.id) : null;
  const canBaseline = Boolean(membership && can(membership.role, "baseline.manage", { isAdmin: user?.isAdmin }));
  const canShiftDates = Boolean(membership && can(membership.role, "wp.changeDates", { isAdmin: user?.isAdmin }));
  const unscheduled = rows.filter((r) => !r.start || !r.due).length;

  // 基线偏差：只比较「已排期且已纳入基线」的条目
  const deviations = rows
    .filter((r) => r.start && r.due && r.baseline)
    .map((r) => {
      const s0 = dayIndex(start, r.baseline!.start);
      const d0 = dayIndex(start, r.baseline!.due);
      const s1 = dayIndex(start, r.start!);
      const d1 = dayIndex(start, r.due!);
      const startShift = s1 - s0;
      const dueShift = d1 - d0;
      const kind = dueShift > 0 ? "late" : dueShift < 0 ? "early" : "onplan";
      return { wpId: Number(r.id), code: r.code, title: r.title, baselineStart: r.baseline!.start, baselineDue: r.baseline!.due, start: r.start!, due: r.due!, startShift, dueShift, kind };
    })
    .sort((a, b) => b.dueShift - a.dueShift);
  const lateCount = deviations.filter((d) => d.kind === "late").length;
  const earlyCount = deviations.filter((d) => d.kind === "early").length;
  const onPlanCount = deviations.filter((d) => d.kind === "onplan").length;
  const uncovered = rows.filter((r) => r.start && r.due && !r.baseline).length;

  // 基线版本历史（最近 5 版）与「较上一版」的完成日期变化
  const baselines = await prisma.projectBaseline.findMany({
    where: { projectId: project.id },
    orderBy: { version: "desc" },
    take: 5,
    select: { version: true, reason: true, createdAt: true, createdById: true, _count: { select: { items: true } } },
  });
  const prevVersion = baselines.length > 1 ? baselines[1].version : null;

  // 跨版趋势：按版本升序取全部基线（最多 8 版），构建「工作包 × 版本」完成日期矩阵
  const allVersions = sp.all === "1";
  const totalVersions = await prisma.projectBaseline.count({ where: { projectId: project.id } });
  // 默认只看最近 8 版：先按 version 倒序取 8 条再反转，避免 "asc + take" 拿到最早的那几版
  const rawTrendVersions = await prisma.projectBaseline.findMany({
    where: { projectId: project.id },
    orderBy: allVersions ? { version: "asc" } : { version: "desc" },
    ...(allVersions ? {} : { take: 8 }),
    select: { id: true, version: true, reason: true, createdAt: true },
  });
  const trendVersions = allVersions ? rawTrendVersions : [...rawTrendVersions].reverse();
  const trendItems = new Map<number, Map<number, Date>>();
  for (const v of trendVersions) {
    const items = await prisma.baselineItem.findMany({ where: { baselineId: v.id }, select: { wpId: true, dueDate: true } });
    trendItems.set(v.version, new Map(items.map((i) => [i.wpId, i.dueDate])));
  }
  const trendWpIds = [...new Set([...trendItems.values()].flatMap((m) => [...m.keys()]))];
  const trendWps = trendWpIds.length
    ? await prisma.workPackage.findMany({ where: { id: { in: trendWpIds } }, select: { id: true, code: true, subject: true }, orderBy: { code: "asc" } })
    : [];
  const trendRows = trendWps.map((w) => ({
    ...w,
    cells: trendVersions.map((v, idx) => {
      const due = trendItems.get(v.version)?.get(w.id) ?? null;
      const prev = idx > 0 ? trendItems.get(trendVersions[idx - 1].version)?.get(w.id) ?? null : null;
      const delta = due && prev ? dayIndex(start, due) - dayIndex(start, prev) : null;
      return { due, delta };
    }),
  }));
  const trendSummary = trendVersions.map((v, idx) => {
    if (idx === 0) return { version: v.version, late: 0, early: 0, same: 0, avg: 0, comparable: 0 };
    const cur = trendItems.get(v.version)!;
    const prev = trendItems.get(trendVersions[idx - 1].version)!;
    let late = 0, early = 0, same = 0, sum = 0, comparable = 0;
    for (const [wpId, due] of cur) {
      const p0 = prev.get(wpId);
      if (!p0) continue;
      const d = dayIndex(start, due) - dayIndex(start, p0);
      comparable++;
      sum += d;
      if (d > 0) late++;
      else if (d < 0) early++;
      else same++;
    }
    return { version: v.version, late, early, same, avg: comparable ? Math.round((sum / comparable) * 10) / 10 : 0, comparable };
  });
  const prevItems = prevVersion
    ? await prisma.baselineItem.findMany({
        where: { baseline: { projectId: project.id, version: prevVersion } },
        select: { wpId: true, dueDate: true },
      })
    : [];
  const prevDue = new Map(prevItems.map((i) => [i.wpId, i.dueDate]));
  const authors = baselines.length
    ? new Map(
        (
          await prisma.user.findMany({
            where: { id: { in: [...new Set(baselines.map((b) => b.createdById))] } },
            select: { id: true, name: true },
          })
        ).map((u) => [u.id, u.name])
      )
    : new Map<number, string>();
  const list = scope === "reg" ? reg : rows.filter((r) => r.start && r.due);

  const bar = (r: (typeof rows)[number]) => {
    if (!r.start || !r.due) return { left: 0, width: 0 };
    const s = Math.max(1, dayIndex(start, r.start));
    const e = Math.max(s, dayIndex(start, r.due));
    return { left: ((s - 1) / totalDays) * 100, width: ((e - s + 1) / totalDays) * 100 };
  };

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">时间线 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{scope === "reg" ? `${reg.length} 条登记事项` : scope === "delay" ? `${deviations.length} 条已基线化` : scope === "trend" ? `${trendVersions.length} 版基线 · ${trendRows.length} 条工作包` : `${rows.length} 条工作包`}</span></h1>
          <div className="page-sub">{fmtMD(start)} → {fmtMD(new Date(start.getTime() + (totalDays - 1) * 86400000))} · 共 {totalDays} 天</div>
        </div>
        <div className="page-actions">
          {canBaseline ? <SetBaselineButton projectId={project.id} version={project.baselineVersion ?? 1} /> : null}
          <div className="segmented">
            <Link className={`pager-btn${scope === "wp" ? " is-on" : ""}`} href="/gantt">工作包</Link>
            <Link className={`pager-btn${scope === "reg" ? " is-on" : ""}`} href="/gantt?scope=reg">登记事项</Link>
            <Link className={`pager-btn${scope === "delay" ? " is-on" : ""}`} href="/gantt?scope=delay">基线偏差</Link>
            <Link className={`pager-btn${scope === "trend" ? " is-on" : ""}`} href="/gantt?scope=trend">基线趋势</Link>
          </div>
        </div>
      </div>

      {scope === "delay" ? (
        <div className="toolbar" style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <span className="tiny" style={{ color: "var(--red)" }}>延期 {lateCount}</span>
          <span className="tiny" style={{ color: "var(--amber)" }}>提前 {earlyCount}</span>
          <span className="tiny dim">与基线一致 {onPlanCount}</span>
          {uncovered > 0 ? <span className="tiny dim">{uncovered} 条未纳入基线</span> : null}
          <span className="tiny dim" style={{ marginLeft: "auto" }}>偏差 = 当前日期 − 基线日期（正数为延后）</span>
        </div>
      ) : scope === "trend" ? (
        <div className="toolbar" style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <span className="tiny dim">每格是该工作包在该版基线里的完成日期，下方小字为相对上一版的变化</span>
          {totalVersions > 8 ? (
            allVersions
              ? <Link className="tiny" href="/gantt?scope=trend" style={{ marginLeft: "auto" }}>只看最近 8 版</Link>
              : <Link className="tiny" href="/gantt?scope=trend&all=1" style={{ marginLeft: "auto" }}>查看全部 {totalVersions} 版</Link>
          ) : null}
          <a className="btn btn-ghost btn-sm" href="/api/export?type=baseline" style={totalVersions > 8 ? undefined : { marginLeft: "auto" }}>导出 CSV</a>
          <a className="btn btn-ghost btn-sm" href="/api/export?type=baseline&format=xlsx">导出 Excel</a>
        </div>
      ) : (
      <div className="toolbar" style={{ display: "flex", gap: 14, alignItems: "center" }}>
        <span className="tiny dim"><i style={{ display: "inline-block", width: 10, height: 8, borderRadius: 2, background: "var(--c-phase)", marginRight: 4 }} />阶段</span>
        <span className="tiny dim"><i style={{ display: "inline-block", width: 10, height: 8, borderRadius: 2, background: "var(--c-done)", marginRight: 4 }} />任务</span>
        <span className="tiny dim"><i style={{ display: "inline-block", width: 8, height: 8, background: "var(--c-milestone)", transform: "rotate(45deg)", marginRight: 4 }} />里程碑</span>
        <span className="tiny dim"><i style={{ display: "inline-block", width: 10, height: 4, borderRadius: 2, background: "var(--c-baseline)", marginRight: 4 }} />基线</span>
        <span className="tiny dim" title={`今天：${fmtMD(new Date())}`}>
          <i style={{ display: "inline-block", width: 2, height: 10, background: "var(--red)", opacity: 0.7, marginRight: 4, verticalAlign: "-1px" }} />今日线
        </span>
        {scope === "wp" && unscheduled > 0 ? (
          <span className="tiny" style={{ color: "var(--amber)" }}>{unscheduled} 条未排期（未设置开始/截止）</span>
        ) : null}
        <span className="tiny dim" style={{ marginLeft: "auto" }}>条宽按天等比 · 基线取当前版本</span>
      </div>
      )}

      {scope === "delay" ? (
        <div className="card">
          <div className="card-body" style={{ padding: 0 }}>
            <table className="data">
              <thead>
                <tr>
                  <th style={{ width: 96 }}>编号</th>
                  <th>工作包</th>
                  <th style={{ width: 168 }} className="col-num">基线区间</th>
                  <th style={{ width: 168 }} className="col-num">当前区间</th>
                  <th style={{ width: 84 }} className="col-num">开始偏差</th>
                  <th style={{ width: 84 }} className="col-num">完成偏差</th>
                  <th style={{ width: 90 }} className="col-num">较上一版</th>
                  <th style={{ width: 72 }}>状态</th>
                </tr>
              </thead>
              <tbody>
                {deviations.length === 0 ? (
                  <tr><td colSpan={8}><div className="empty-state"><h3>还没有可对比的基线</h3><p>先在工作包视图点「设基线」，之后这里会显示每条的排期偏差。</p></div></td></tr>
                ) : null}
                {deviations.map((d) => {
                  const badge = d.kind === "late" ? "badge-red" : d.kind === "early" ? "badge-amber" : "badge-green";
                  const label = d.kind === "late" ? "延后" : d.kind === "early" ? "提前" : "一致";
                  return (
                    <tr key={d.code}>
                      <td className="mono">{d.code}</td>
                      <td className="sm">{d.title}</td>
                      <td className="col-num sm dim">{fmtMD(d.baselineStart)} → {fmtMD(d.baselineDue)}</td>
                      <td className="col-num sm">{fmtMD(d.start)} → {fmtMD(d.due)}</td>
                      <td className="col-num sm" style={{ color: d.startShift > 0 ? "var(--red)" : d.startShift < 0 ? "var(--amber)" : undefined }}>
                        {d.startShift > 0 ? `+${d.startShift}` : d.startShift} 天
                      </td>
                      <td className="col-num sm" style={{ color: d.dueShift > 0 ? "var(--red)" : d.dueShift < 0 ? "var(--amber)" : undefined }}>
                        {d.dueShift > 0 ? `+${d.dueShift}` : d.dueShift} 天
                      </td>
                      <td>
                        {(() => {
                          const prev = prevDue.get(d.wpId);
                          if (!prevVersion) return <span className="tiny dim">首版</span>;
                          if (!prev) return <span className="tiny dim">新增</span>;
                          const delta = dayIndex(start, d.baselineDue) - dayIndex(start, prev);
                          if (delta === 0) return <span className="tiny dim">—</span>;
                          return (
                            <span className="sm" style={{ color: delta > 0 ? "var(--red)" : "var(--amber)" }}>
                              {delta > 0 ? `+${delta}` : delta} 天
                            </span>
                          );
                        })()}
                      </td>
                      <td><span className={`badge ${badge}`}>{label}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {baselines.length ? (
            <div className="card-body" style={{ borderTop: "1px solid var(--line-2)" }}>
              <div className="tiny dim" style={{ marginBottom: 6 }}>基线版本历史（最近 {baselines.length} 版，当前 v{baselines[0].version}）</div>
              <ul className="sm" style={{ margin: 0, paddingLeft: 16, lineHeight: 1.9 }}>
                {baselines.map((b) => (
                  <li key={b.version}>
                    <b>v{b.version}</b> · {b._count.items} 条 · {authors.get(b.createdById) ?? b.createdById} · {fmtMD(b.createdAt)}
                    {b.reason ? <span className="dim"> — {b.reason}</span> : null}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : scope === "trend" ? (
        <div className="card">
          <div className="card-body" style={{ padding: 0 }}>
            <table className="data">
              <thead>
                <tr>
                  <th style={{ width: 110 }}>编号</th>
                  <th>工作包</th>
                  {trendVersions.map((v) => (
                    <th key={v.version} className="col-num" style={{ width: 116 }}>v{v.version}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {trendRows.length === 0 ? (
                  <tr><td colSpan={2 + trendVersions.length}><div className="empty-state"><h3>还没有基线</h3><p>先在工作包视图点「设基线」，第二版起这里会出现趋势。</p></div></td></tr>
                ) : null}
                {trendRows.map((r) => (
                  <tr key={r.id}>
                    <td className="mono">{r.code}</td>
                    <td className="sm">{r.subject}</td>
                    {r.cells.map((c, i) => (
                      <td key={i} className="col-num sm">
                        {c.due ? fmtMD(c.due) : "—"}
                        {c.delta !== null && c.delta !== 0 ? (
                          <div className="tiny" style={{ color: c.delta > 0 ? "var(--red)" : "var(--amber)" }}>
                            {c.delta > 0 ? `+${c.delta}` : c.delta} 天
                          </div>
                        ) : null}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
              {trendRows.length ? (
                <tfoot>
                  <tr>
                    <td className="sm dim">汇总</td>
                    <td className="sm dim">延后 / 提前 / 一致 · 平均偏差</td>
                    {trendSummary.map((x, i) => (
                      <td key={i} className="col-num tiny dim">
                        {i === 0 ? "基准版" : `${x.late} / ${x.early} / ${x.same} · ${x.avg > 0 ? "+" : ""}${x.avg} 天`}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              ) : null}
            </table>
          </div>
        </div>
      ) : (
      <div className="card" style={{ overflow: "hidden" }}>
        <div style={{ display: "grid", gridTemplateColumns: "320px 1fr", borderBottom: "1px solid var(--line-2)" }}>
          <div style={{ padding: "8px 12px", fontSize: 11, color: "var(--text-3)" }}>{scope === "reg" ? "登记事项" : "工作包"}</div>
          <div style={{ position: "relative", height: 28 }}>
            {months.map((m) => (
              <span key={m.label} data-month={m.label} style={{ position: "absolute", left: `${m.left}%`, width: `${m.width}%`, fontSize: 11, color: "var(--text-3)", padding: "6px 8px", borderLeft: "1px solid var(--line-3)" }}>{m.label}</span>
            ))}
          </div>
        </div>

        {list.map((r) => {
          const b = bar(r);
          const isMilestone = r.kind === "milestone";
          return (
            <div key={r.id} style={{ display: "grid", gridTemplateColumns: "320px 1fr", borderBottom: "1px solid var(--line-3)", alignItems: "center" }}>
              <div style={{ padding: "7px 12px", display: "flex", gap: 8, alignItems: "center", minWidth: 0 }}>
                <span className="mono tiny dim" style={{ flex: "none" }}>{r.code}</span>
                {r.href ? <Link className="sm" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} href={r.href}>{r.title}</Link> : <span className="sm">{r.title}</span>}
                {r.owner ? <span className="tiny dim" style={{ marginLeft: "auto", flex: "none" }}>{r.owner}</span> : null}
              </div>
              <div style={{ position: "relative", height: 30, background: "repeating-linear-gradient(to right, transparent 0 calc(100%/12), var(--line-3) calc(100%/12) calc(100%/12 + 1px))" }}>
                {todayLeft !== null ? <span title={`今天：${fmtMD(new Date())}`} style={{ position: "absolute", top: 0, bottom: 0, left: `${todayLeft}%`, width: 1, background: "var(--red)", opacity: 0.7 }} /> : null}
                {r.baseline && r.start && r.due ? (
                  <span style={{ position: "absolute", top: 19, height: 4, borderRadius: 2, background: "var(--c-baseline)", left: `${((Math.max(1, dayIndex(start, r.baseline.start)) - 1) / totalDays) * 100}%`, width: `${((Math.max(1, dayIndex(start, r.baseline.due)) - Math.max(1, dayIndex(start, r.baseline.start)) + 1) / totalDays) * 100}%` }} />
                ) : null}
                {isMilestone ? (
                  <span title={`${r.code} ${r.title}`} style={{ position: "absolute", top: 10, left: `${b.left}%`, width: 10, height: 10, background: KIND_COLOR.milestone, transform: "rotate(45deg)" }} />
                ) : (
                  <DraggableBar
                    wpId={Number(r.id)}
                    code={r.code}
                    title={r.title}
                    left={b.left}
                    width={Math.max(0.6, b.width)}
                    color={KIND_COLOR[r.kind] ?? "var(--c-done)"}
                    opacity={r.kind === "phase" ? 0.55 : 0.92}
                    totalDays={totalDays}
                    canDrag={scope === "wp" && canShiftDates}
                  />
                )}
              </div>
            </div>
          );
        })}

        {list.length === 0 ? <div className="empty-state"><h3>暂无数据</h3></div> : null}
      </div>
      )}
    </div>
  );
}
