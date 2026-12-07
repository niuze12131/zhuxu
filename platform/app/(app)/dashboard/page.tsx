export const dynamic = "force-dynamic";

import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { scopedMemberIds, scopedProjectIds } from "@/lib/data/scope";
import { currentProject } from "@/lib/data/work-packages";
import { completionTrend, monthCalendar } from "@/lib/data/dashboard";
import { fmtMD } from "@/lib/format";
import { WeeklyTrend } from "@/components/weekly-trend";
import { MonthCalendar } from "@/components/month-calendar";

const STATUS_DOT: Record<string, string> = {
  not_started: "var(--text-4)",
  in_progress: "var(--brand)",
  blocked: "var(--red)",
  done: "var(--green)",
};

function currentMonthCN() {
  const cn = new Date(Date.now() + 8 * 3600_000);
  return `${cn.getUTCFullYear()}-${String(cn.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const sp = await searchParams;
  const user = await getSessionUser();
  const current = await currentProject();
  const projectIds = user ? await scopedProjectIds(user.id, user.isAdmin) : [];
  const myMemberIds = user ? await scopedMemberIds(user.id, projectIds) : [];
  const scope = { projectId: { in: projectIds } };
  const month = /^\d{4}-\d{2}$/.test(sp.m ?? "") ? sp.m! : currentMonthCN();

  const [activeProjects, todoCount, doneThisMonth, overdue, trend, calendar, todos] = await Promise.all([
    prisma.project.count({ where: { status: "active", archivedAt: null, id: { in: projectIds } } }),
    prisma.workPackage.count({
      where: {
        deletedAt: null,
        status: { code: { in: ["in_progress", "blocked", "not_started"] } },
        ...scope,
        ...(myMemberIds.length ? { assigneeId: { in: myMemberIds } } : { assigneeId: -1 }),
      },
    }),
    prisma.workPackage.count({
      where: { deletedAt: null, status: { code: "done" }, ...scope, completedAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } },
    }),
    prisma.workPackage.count({ where: { deletedAt: null, dueDate: { lt: new Date() }, status: { code: { not: "done" } }, ...scope } }),
    completionTrend(projectIds),
    monthCalendar(projectIds, month),
    prisma.workPackage.findMany({
      where: {
        deletedAt: null,
        projectId: { in: projectIds },
        status: { code: { not: "done" } },
        ...(myMemberIds.length ? { assigneeId: { in: myMemberIds } } : { assigneeId: -1 }),
      },
      take: 40,
      select: {
        id: true, code: true, subject: true, dueDate: true, progress: true,
        status: { select: { code: true, name: true } },
        project: { select: { name: true } },
      },
    }),
  ]);

  const myTodos = todos
    .sort((a, b) => (a.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER))
    .slice(0, 7);

  const kpis = [
    { label: "进行中项目", value: activeProjects, unit: "个" },
    { label: "我的待办", value: todoCount, unit: "项" },
    { label: "本月完成", value: doneThisMonth, unit: "个" },
    { label: "逾期事项", value: overdue, unit: "项", tone: "red" as const },
  ];

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">工作台</h1>
          <div className="page-sub">
            {new Date().toLocaleDateString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" })} · 你好，{user?.name ?? "访客"}
            {current ? <> · 当前项目 <Link href="/overview">{current.name}</Link></> : null}
          </div>
        </div>
      </div>

      <div className="kpi-grid-4 mb-3">
        {kpis.map((k) => (
          <div key={k.label} className="card kpi">
            <div className="kpi-label">{k.label}</div>
            <div className="kpi-value">
              <b style={k.tone === "red" && k.value > 0 ? { color: "var(--red)" } : undefined}>{k.value}</b>
              <span>{k.unit}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="dash-top mb-3">
      <section className="card">
        <div className="card-head">
          <div className="card-title">完成趋势</div>
          <div className="right trend-legend">
            <span className="tiny dim"><i className="trend-key is-done" />每周完成</span>
            <span className="tiny dim"><i className="trend-key is-created" />每周新增</span>
            <span className="tiny" style={{ color: "var(--text-3)" }}>本周完成 <b className="mono">{trend.done.at(-1) ?? 0}</b></span>
          </div>
        </div>
        <div className="card-body trend-body">
          <WeeklyTrend labels={trend.labels} created={trend.created} done={trend.done} />
        </div>
      </section>

        <section className="card">
          <div className="card-head"><div className="card-title">日历</div><div className="right"><span className="tiny dim">截止 / 会议 / 交付物</span></div></div>
          <div className="card-body">
            <MonthCalendar calendar={calendar} />
          </div>
        </section>
      </div>

      <section className="card">
          <div className="card-head">
            <div className="card-title">我的待办</div>
            <div className="right"><Link className="tiny" href="/work-packages">全部工作包 →</Link></div>
          </div>
          <div className="card-body">
            {myTodos.length === 0 ? (
              <div className="empty-state" style={{ padding: "30px 16px" }}>
                <h3>暂无待办</h3>
                <p>没有指派给你的未完成工作包。</p>
              </div>
            ) : (
              <div className="todo-grid">
            {myTodos.map((w) => {
              const overdueWp = Boolean(w.dueDate && w.dueDate < new Date());
              return (
                <div key={w.id} className="dash-todo todo-card">
                  <span className="todo-dot" style={{ background: STATUS_DOT[w.status.code] ?? "var(--text-4)" }} />
                  <div className="dash-todo-main">
                    <Link className="sm strong" href={`/work-packages/${w.id}`}>{w.subject}</Link>
                    <div className="tiny dim">{w.code} · {w.project.name} · {w.status.name}</div>
                  </div>
                  <div className="dash-progress" title={`完成度 ${w.progress}%`}><i style={{ width: `${w.progress}%` }} /></div>
                  <span className={`todo-due${overdueWp ? " is-over" : ""}`}>{w.dueDate ? fmtMD(w.dueDate) : "未排期"}</span>
                </div>
              );
            })}
              </div>
            )}
          </div>
        </section>
    </div>
  );
}
