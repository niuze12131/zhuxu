export const dynamic = "force-dynamic";

import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { scopedMemberIds, scopedProjectIds } from "@/lib/data/scope";
import { currentProject } from "@/lib/data/work-packages";
import { portfolio } from "@/lib/data/portfolio";
import { fmtMD, fmtDT } from "@/lib/format";
import { collectRemindersForProjects } from "@/lib/domain/reminders";

const HEALTH: Record<string, { label: string; badge: string }> = {
  normal: { label: "正常", badge: "badge-green" },
  at_risk: { label: "有风险", badge: "badge-amber" },
  critical: { label: "严重", badge: "badge-red" },
};

const STATUS_BADGE: Record<string, string> = {
  not_started: "badge-gray",
  in_progress: "badge-blue",
  blocked: "badge-red",
  done: "badge-green",
};

export default async function DashboardPage() {
  const user = await getSessionUser();
  // 工作台反映「我参与的全部项目」
  const current = await currentProject();
  const projectIds = user ? await scopedProjectIds(user.id, user.isAdmin) : [];
  const myMemberIds = user ? await scopedMemberIds(user.id, projectIds) : [];
  const scope = { projectId: { in: projectIds } };

  const [activeProjects, todoCount, doneThisMonth, overdue, allReminders] = await Promise.all([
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
    collectRemindersForProjects(projectIds),
  ]);

  const todayStart = new Date().setHours(0, 0, 0, 0);
  const soonAll = allReminders
    .filter((r) => ["workpackage", "milestone"].includes(r.kind))
    .filter((r) => {
      const days = Math.ceil((new Date(r.due).setHours(0, 0, 0, 0) - todayStart) / 86400000);
      return days >= 0 && days <= 7;
    });

  const [projectRows, todoWps, riskOpen, vulnOpen, reqbugOpen, activities] = await Promise.all([
    portfolio(projectIds),
    prisma.workPackage.findMany({
      where: {
        deletedAt: null,
        projectId: { in: projectIds },
        status: { code: { not: "done" } },
        ...(myMemberIds.length ? { assigneeId: { in: myMemberIds } } : { assigneeId: -1 }),
      },
      take: 30,
      select: {
        id: true, code: true, subject: true, dueDate: true, progress: true,
        status: { select: { code: true, name: true } },
        project: { select: { id: true, name: true } },
      },
    }),
    prisma.riskDetail.count({ where: { wp: { projectId: { in: projectIds }, deletedAt: null }, status: { notIn: ["closed", "mitigated"] } } }),
    prisma.vulnRecord.count({ where: { projectId: { in: projectIds }, deletedAt: null, status: { notIn: ["closed", "accepted"] } } }),
    prisma.reqBugRecord.count({ where: { projectId: { in: projectIds }, deletedAt: null, status: { notIn: ["released", "rejected", "closed", "wont_fix"] } } }),
    prisma.activity.findMany({
      where: { projectId: { in: projectIds } },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { id: true, projectId: true, actorId: true, action: true, summary: true, createdAt: true },
    }),
  ]);

  const todos = todoWps
    .sort((a, b) => (a.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER) - (b.dueDate?.getTime() ?? Number.MAX_SAFE_INTEGER))
    .slice(0, 6);

  const projectName = new Map(projectRows.map((p) => [p.id, p.name]));
  const actorIds = [...new Set(activities.map((a) => a.actorId))];
  const actors = await prisma.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, name: true } });
  const actorName = new Map(actors.map((a) => [a.id, a.name]));

  const healthProjects = [...projectRows]
    .sort((a, b) => {
      const rank = (h: string) => (h === "critical" ? 0 : h === "at_risk" ? 1 : 2);
      return rank(a.health) - rank(b.health) || a.name.localeCompare(b.name, "zh-CN");
    })
    .slice(0, 6);

  const kpis: { label: string; value: number; unit: string; href?: string; tone?: string }[] = [
    { label: "进行中项目", value: activeProjects, unit: "个" },
    { label: "我的待办", value: todoCount, unit: "项" },
    { label: "7 天内到期", value: soonAll.length, unit: "项", href: "/reminders", tone: soonAll.length > 0 ? "amber" : undefined },
    { label: "本月完成", value: doneThisMonth, unit: "个" },
    { label: "逾期事项", value: overdue, unit: "项", href: "/reminders", tone: overdue > 0 ? "red" : undefined },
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
        <div className="page-actions">
          <Link className="btn btn-ghost btn-sm" href="/reminders">到期提醒</Link>
          <Link className="btn btn-primary btn-sm" href="/work-packages/new">新建工作包</Link>
        </div>
      </div>

      <div className="kpi-grid-5 mb-3">
        {kpis.map((k) => {
          const body = (
            <>
              <div className="kpi-label">{k.label}</div>
              <div className="kpi-value">
                <b style={{ color: k.tone === "red" ? "var(--red)" : k.tone === "amber" ? "var(--amber)" : undefined }}>{k.value}</b>
                <span>{k.unit}</span>
              </div>
            </>
          );
          return k.href ? (
            <Link key={k.label} className="card kpi kpi-link" href={k.href}>{body}</Link>
          ) : (
            <div key={k.label} className="card kpi">{body}</div>
          );
        })}
      </div>

      <div className="dash-grid">
        <div className="stack">
          <section className="card">
            <div className="card-head">
              <div className="card-title">我的待办</div>
              <div className="right"><Link className="tiny" href="/work-packages">全部 →</Link></div>
            </div>
            <div className="card-body" style={{ padding: 0 }}>
              {todos.length === 0 ? <div className="empty-state" style={{ padding: "22px 16px" }}><h3>暂无待办</h3><p>没有指派给你的未完成工作包。</p></div> : (
                todos.map((w) => {
                  const overdueWp = Boolean(w.dueDate && w.dueDate < new Date());
                  return (
                    <div key={w.id} className="dash-todo">
                      <span className={`badge ${STATUS_BADGE[w.status.code] ?? "badge-gray"}`}>{w.status.name}</span>
                      <div className="dash-todo-main">
                        <Link className="sm strong" href={`/work-packages/${w.id}`}>{w.subject}</Link>
                        <div className="tiny dim">{w.code} · {w.project.name}</div>
                      </div>
                      <div className="dash-progress" title={`完成度 ${w.progress}%`}><i style={{ width: `${w.progress}%` }} /></div>
                      <span className={`tiny ${overdueWp ? "" : "dim"}`} style={overdueWp ? { color: "var(--red)", fontWeight: 600 } : undefined}>
                        {w.dueDate ? fmtMD(w.dueDate) : "未排期"}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="card">
            <div className="card-head">
              <div className="card-title">项目健康</div>
              <div className="right"><Link className="tiny" href="/portfolio">项目总览 →</Link></div>
            </div>
            <div className="card-body" style={{ padding: 0 }}>
              {healthProjects.length === 0 ? <div className="empty-state" style={{ padding: "22px 16px" }}><h3>还没有项目</h3></div> : healthProjects.map((p) => {
                const h = HEALTH[p.health] ?? { label: p.health, badge: "badge-gray" };
                return (
                  <div key={p.id} className="dash-project">
                    <div className="dash-project-name">
                      <Link className="sm strong" href="/overview">{p.name}</Link>
                      <div className="tiny dim">{p.code} · {p.manager}</div>
                    </div>
                    <span className={`badge ${h.badge}`}>{h.label}</span>
                    <span className="tiny dim">风险 {p.risks}</span>
                    <span className="tiny dim">工作包 {p.wps}</span>
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <div className="stack">
          <section className="card">
            <div className="card-head"><div className="card-title">待处理</div></div>
            <div className="card-body" style={{ display: "grid", gap: 8 }}>
              {[
                { label: "风险 / 问题", value: riskOpen, href: "/risks", badge: "badge-amber" },
                { label: "漏洞", value: vulnOpen, href: "/vulns", badge: "badge-violet" },
                { label: "需求 / 缺陷", value: reqbugOpen, href: "/reqbug", badge: "badge-blue" },
              ].map((x) => (
                <Link key={x.label} className="dash-pending" href={x.href}>
                  <span className={`badge ${x.badge}`}>{x.label}</span>
                  <b>{x.value}</b>
                  <span className="tiny dim">条未关闭</span>
                  <span className="dash-arrow">→</span>
                </Link>
              ))}
            </div>
          </section>

          <section className="card">
            <div className="card-head"><div className="card-title">最近动态</div></div>
            <div className="card-body" style={{ padding: 0 }}>
              {activities.length === 0 ? <div className="empty-state" style={{ padding: "18px 16px" }}><h3>暂无动态</h3></div> : activities.map((a) => (
                <div key={a.id} className="dash-feed">
                  <span className="dash-feed-dot" />
                  <div>
                    <div className="sm">{a.summary ?? a.action}</div>
                    <div className="tiny dim">
                      {projectName.get(a.projectId ?? 0) ?? "—"} · {actorName.get(a.actorId) ?? "系统"} · {fmtDT(a.createdAt)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
