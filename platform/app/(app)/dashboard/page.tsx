export const dynamic = "force-dynamic";

import Link from "next/link";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { scopedMemberIds, scopedProjectIds } from "@/lib/data/scope";
import { currentProject } from "@/lib/data/work-packages";
import { fmtMD } from "@/lib/format";
import { collectReminders } from "@/lib/domain/reminders";

export default async function DashboardPage() {
  const user = await getSessionUser();
  // 工作台只反映「我参与的项目」
  const current = await currentProject();
  const projectIds = user ? await scopedProjectIds(user.id, user.isAdmin) : [];
  const myMemberIds = user ? await scopedMemberIds(user.id, projectIds) : [];
  const scope = { projectId: { in: projectIds } };

  const [activeProjects, myTodos, doneThisMonth, overdue] = await Promise.all([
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
    prisma.workPackage.count({
      where: current
        ? { deletedAt: null, projectId: current.id, dueDate: { lt: new Date() }, status: { code: { not: "done" } } }
        : { id: -1 },
    }),
  ]);

  // 与「到期提醒」同一数据源：只看当前项目，未来 7 天内
  const allReminders = current ? await collectReminders(current.id) : [];
  const soon = allReminders
    .filter((r) => ["workpackage", "milestone"].includes(r.kind))
    .filter((r) => {
      const days = Math.ceil((new Date(r.due).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / 86400000);
      return days >= 0 && days <= 7;
    })
    .slice(0, 5);

  const kpis = [
    ["进行中项目", activeProjects, "个"],
    ["我的待办", myTodos, "项"],
    ["本月完成工作包", doneThisMonth, "个"],
    ["逾期事项（当前项目）", overdue, "项"],
  ] as const;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">工作台</h1>
          <div className="page-sub">
            {new Date().toLocaleDateString("zh-CN")} · 你好，{user?.name} · 当前项目 {current?.name ?? "未选择"}
          </div>
        </div>
      </div>

      <div className="grid-4 mb-3">
        {kpis.map(([label, value, unit]) => (
          <div className="card kpi" key={label}>
            <div className="kpi-label">{label}</div>
            <div className="kpi-value">
              <b>{value}</b>
              <span>{unit}</span>
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-head">
          <div className="card-title">即将到期（7 天内）</div>
          <div className="right"><Link className="tiny" href="/reminders">到期提醒 →</Link></div>
        </div>
        <div className="card-body">
          <div className="table-scroll">
          <table className="data">
            <thead>
              <tr><th>编号</th><th>工作包</th><th>项目</th><th className="col-num">截止</th></tr>
            </thead>
            <tbody>
              {soon.length === 0 ? <tr><td colSpan={4} className="sm dim">未来 7 天没有到期的工作包</td></tr> : null}
              {soon.map((r) => (
                <tr key={`${r.kind}-${r.id}`}>
                  <td className="mono">{r.id}</td>
                  <td><Link href={r.link}>{r.title}</Link></td>
                  <td className="sm dim">{r.projectName}</td>
                  <td className="col-num">{fmtMD(r.due)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </div>
      </div>
    </div>
  );
}
