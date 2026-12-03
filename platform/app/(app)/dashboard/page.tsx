export const dynamic = "force-dynamic";

import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { scopedMemberIds, scopedProjectIds } from "@/lib/data/scope";
import { currentProject } from "@/lib/data/work-packages";
import { fmtMD } from "@/lib/format";

export default async function DashboardPage() {
  const user = await getSessionUser();
  // 工作台只反映「我参与的项目」
  const current = await currentProject();
  const projectIds = user ? await scopedProjectIds(user.id, user.isAdmin) : [];
  const myMemberIds = user ? await scopedMemberIds(user.id, projectIds) : [];
  const scope = { projectId: { in: projectIds } };

  const [activeProjects, myTodos, doneThisMonth, overdue, upcoming] = await Promise.all([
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
    prisma.workPackage.findMany({
      where: { deletedAt: null, status: { code: { not: "done" } }, dueDate: { gte: new Date() }, ...scope },
      orderBy: { dueDate: "asc" },
      take: 3,
      select: { code: true, subject: true, dueDate: true, status: { select: { name: true } } },
    }),
  ]);

  const kpis = [
    ["进行中项目", activeProjects, "个"],
    ["我的待办", myTodos, "项"],
    ["本月完成工作包", doneThisMonth, "个"],
    ["逾期事项", overdue, "项"],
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
          <div className="card-title">即将到期</div>
          <div className="right"><span className="tiny dim">按截止日升序</span></div>
        </div>
        <div className="card-body">
          <div className="table-scroll">
          <table className="data">
            <thead>
              <tr><th>编号</th><th>工作包</th><th>状态</th><th className="col-num">截止</th></tr>
            </thead>
            <tbody>
              {upcoming.map((w) => (
                <tr key={w.code}>
                  <td className="mono">{w.code}</td>
                  <td>{w.subject}</td>
                  <td><span className="badge badge-blue">{w.status.name}</span></td>
                  <td className="col-num">{fmtMD(w.dueDate)}</td>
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
