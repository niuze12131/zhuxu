export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentProject } from "@/lib/data/work-packages";
import { dayIndex, ganttData } from "@/lib/data/gantt";
import { fmtMD } from "@/lib/format";

const KIND_COLOR: Record<string, string> = {
  phase: "var(--c-phase)", task: "var(--c-done)", milestone: "var(--c-milestone)",
  risk: "var(--c-milestone)", vuln: "var(--c-late)", req: "var(--c-info)", bug: "var(--c-violet)",
};

export default async function GanttPage({ searchParams }: { searchParams: Promise<{ scope?: string }> }) {
  const sp = await searchParams;
  const scope = sp.scope === "reg" ? "reg" : "wp";
  const project = await currentProject();
  if (!project) return null;
  const { start, totalDays, rows, reg, months, todayLeft } = await ganttData(project.id);
  const unscheduled = rows.filter((r) => !r.start || !r.due).length;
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
          <h1 className="page-title">时间线 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{scope === "reg" ? `${reg.length} 条登记事项` : `${rows.length} 条工作包`}</span></h1>
          <div className="page-sub">{fmtMD(start)} → {fmtMD(new Date(start.getTime() + (totalDays - 1) * 86400000))} · 共 {totalDays} 天</div>
        </div>
        <div className="page-actions">
          <div className="segmented">
            <Link className={`pager-btn${scope === "wp" ? " is-on" : ""}`} href="/gantt">工作包</Link>
            <Link className={`pager-btn${scope === "reg" ? " is-on" : ""}`} href="/gantt?scope=reg">登记事项</Link>
          </div>
        </div>
      </div>

      <div className="toolbar" style={{ display: "flex", gap: 14, alignItems: "center" }}>
        <span className="tiny dim"><i style={{ display: "inline-block", width: 10, height: 8, borderRadius: 2, background: "var(--c-phase)", marginRight: 4 }} />阶段</span>
        <span className="tiny dim"><i style={{ display: "inline-block", width: 10, height: 8, borderRadius: 2, background: "var(--c-done)", marginRight: 4 }} />任务</span>
        <span className="tiny dim"><i style={{ display: "inline-block", width: 8, height: 8, background: "var(--c-milestone)", transform: "rotate(45deg)", marginRight: 4 }} />里程碑</span>
        <span className="tiny dim"><i style={{ display: "inline-block", width: 10, height: 4, borderRadius: 2, background: "var(--c-baseline)", marginRight: 4 }} />基线</span>
        {scope === "wp" && unscheduled > 0 ? (
          <span className="tiny" style={{ color: "var(--amber)" }}>{unscheduled} 条未排期（未设置开始/截止）</span>
        ) : null}
        <span className="tiny dim" style={{ marginLeft: "auto" }}>条宽按天等比 · 基线取当前版本</span>
      </div>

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
                {todayLeft !== null ? <span style={{ position: "absolute", top: 0, bottom: 0, left: `${todayLeft}%`, width: 1, background: "var(--red)", opacity: 0.7 }} /> : null}
                {r.baseline && r.start && r.due ? (
                  <span style={{ position: "absolute", top: 19, height: 4, borderRadius: 2, background: "var(--c-baseline)", left: `${((Math.max(1, dayIndex(start, r.baseline.start)) - 1) / totalDays) * 100}%`, width: `${((Math.max(1, dayIndex(start, r.baseline.due)) - Math.max(1, dayIndex(start, r.baseline.start)) + 1) / totalDays) * 100}%` }} />
                ) : null}
                {isMilestone ? (
                  <span title={`${r.code} ${r.title}`} style={{ position: "absolute", top: 10, left: `${b.left}%`, width: 10, height: 10, background: KIND_COLOR.milestone, transform: "rotate(45deg)" }} />
                ) : (
                  <span title={`${r.code} ${r.title}`} style={{ position: "absolute", top: 8, height: 12, borderRadius: 3, left: `${b.left}%`, width: `${Math.max(0.6, b.width)}%`, background: KIND_COLOR[r.kind] ?? "var(--c-done)", opacity: r.kind === "phase" ? 0.55 : 0.92 }} />
                )}
              </div>
            </div>
          );
        })}

        {list.length === 0 ? <div className="empty-state"><h3>暂无数据</h3></div> : null}
      </div>
    </div>
  );
}
