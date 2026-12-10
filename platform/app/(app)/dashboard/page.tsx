export const dynamic = "force-dynamic";

import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { scopedMemberIds, scopedProjectIds } from "@/lib/data/scope";
import { currentProject } from "@/lib/data/work-packages";
import { completionTrend, monthCalendar } from "@/lib/data/dashboard";
import { collectRemindersForProjects } from "@/lib/domain/reminders";
import { portfolio } from "@/lib/data/portfolio";
import { StatusDonut } from "@/components/status-donut";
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

  const [activeProjects, todoCount, doneThisMonth, overdue, trend, calendar, todos, statusRows, statusList, projectRows, doneByProject, allReminders] = await Promise.all([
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
    prisma.workPackage.groupBy({ by: ["statusId"], where: { deletedAt: null, code: { startsWith: "WP-" }, ...scope }, _count: { _all: true } }),
    prisma.wpStatus.findMany({ orderBy: { sort: "asc" }, select: { id: true, code: true, name: true } }),
    portfolio(projectIds),
    prisma.workPackage.groupBy({ by: ["projectId"], where: { deletedAt: null, code: { startsWith: "WP-" }, status: { code: "done" }, ...scope }, _count: { _all: true } }),
    collectRemindersForProjects(projectIds),
  ]);

  // 7 天内到期（与提醒页同源）
  const todayStart = new Date().setHours(0, 0, 0, 0);
  const dueSoon = allReminders
    .filter((r) => ["workpackage", "milestone"].includes(r.kind))
    .filter((r) => {
      const days = Math.ceil((new Date(r.due).setHours(0, 0, 0, 0) - todayStart) / 86400000);
      return days >= 0 && days <= 7;
    }).length;

  const DONUT_COLORS: Record<string, string> = {
    not_started: "var(--text-4)",
    in_progress: "var(--brand)",
    blocked: "var(--red)",
    done: "var(--green)",
  };
  const statusMap = new Map(statusList.map((x) => [x.id, x]));
  const statusSegments = statusRows.map((r) => {
    const st = statusMap.get(r.statusId);
    return { code: st?.code ?? String(r.statusId), name: st?.name ?? "未知", count: r._count._all, color: DONUT_COLORS[st?.code ?? ""] ?? "var(--text-4)" };
  });
  const statusTotal = statusSegments.reduce((a, b) => a + b.count, 0);

  const doneMap = new Map(doneByProject.map((d) => [d.projectId, d._count._all]));
  const progressProjects = [...projectRows]
    .map((p) => ({ id: p.id, name: p.name, code: p.code, health: p.health, total: p.wps, done: doneMap.get(p.id) ?? 0 }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 6);

  const myTodos = todos
    .sort((a, b) => (a.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER))
    .slice(0, 7);

  const kpis = [
    { label: "进行中项目", value: activeProjects, unit: "个" },
    { label: "我的待办", value: todoCount, unit: "项" },
    { label: "7 天内到期", value: dueSoon, unit: "项", tone: dueSoon > 0 ? ("amber" as const) : undefined },
    { label: "本月完成", value: doneThisMonth, unit: "个" },
    { label: "逾期事项", value: overdue, unit: "项", tone: overdue > 0 ? ("red" as const) : undefined },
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

      <section className="xmas-banner">
        <img className="xh-deco xh-holly" src="/christmas/hq/holly.svg" alt="" aria-hidden />
        <img className="xh-deco xh-tree" src="/christmas/hq/tree.svg" alt="" aria-hidden />
        <img className="xh-deco xh-bells" src="/christmas/hq/bells.svg" alt="" aria-hidden />
        <img className="xh-deco xh-stockings" src="/christmas/hq/stockings.svg" alt="" aria-hidden />
        <img className="xh-deco xh-orn1" src="/christmas/hq/ornament-red.svg" alt="" aria-hidden />
        <img className="xh-deco xh-orn2" src="/christmas/hq/ornament-green.svg" alt="" aria-hidden />
        <img className="xh-deco xh-snow1" src="/christmas/hq/snow6.svg" alt="" aria-hidden />
        <img className="xh-deco xh-snow2" src="/christmas/hq/snow6.svg" alt="" aria-hidden />
        <div className="xmas-banner-copy">
          <span className="xmas-kicker">MERRY CHRISTMAS</span>
          <h2>圣诞快乐</h2>
          <p>愿每个里程碑都如期点亮，愿这一年的收尾顺利漂亮。</p>
        </div>
      </section>

      <div className="kpi-grid-5 mb-3">
        {kpis.map((k) => (
          <div key={k.label} className="card kpi">
            <div className="kpi-label">{k.label}</div>
            <div className="kpi-value">
              <b style={k.tone === "red" ? { color: "var(--red)" } : k.tone === "amber" ? { color: "var(--amber)" } : undefined}>{k.value}</b>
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
          <div className="card-head"><div className="card-title">状态分布</div></div>
          <div className="card-body donut-body"><StatusDonut segments={statusSegments} total={statusTotal} /></div>
        </section>
      </div>

      <div className="dash-bottom">
        <section className="card">
          <div className="card-head"><div className="card-title">日历</div><div className="right"><span className="tiny dim">截止 / 会议 / 交付物</span></div></div>
          <div className="card-body cal-body">
            <MonthCalendar calendar={calendar} />
          </div>
        </section>

        <div className="stack dash-right">
          <section className="card">
            <div className="card-head">
              <div className="card-title">我的待办</div>
              <div className="right"><Link className="tiny" href="/work-packages">全部工作包 →</Link></div>
            </div>
            <div className="card-body">
              {myTodos.length === 0 ? (
                <div className="empty-state" style={{ padding: "22px 16px" }}>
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

          <section className="card">
            <div className="card-head">
              <div className="card-title">项目进度</div>
              <div className="right"><Link className="tiny" href="/portfolio">项目总览 →</Link></div>
            </div>
            <div className="card-body">
              {progressProjects.length === 0 ? <span className="sm dim">还没有项目</span> : (
                <div className="proj-progress-grid">
                  {progressProjects.map((p) => {
                    const pct = p.total > 0 ? Math.round((p.done / p.total) * 100) : 0;
                    const health = p.health === "critical" ? "var(--red)" : p.health === "at_risk" ? "var(--amber)" : "var(--green)";
                    return (
                      <div key={p.id} className="proj-progress">
                        <div className="proj-progress-head">
                          <span className="sm strong">{p.name}</span>
                          <span className="tiny dim mono">{pct}%</span>
                        </div>
                        <div className="proj-bar"><i style={{ width: `${pct}%` }} /></div>
                        <div className="tiny dim">
                          <i className="proj-dot" style={{ background: health }} />
                          {p.done}/{p.total} 个工作包
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
