export const dynamic = "force-dynamic";

import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { fmtMD } from "@/lib/format";

export default async function DashboardPage() {
  const user = await getSessionUser();
  const project = await prisma.project.findFirst({ where: { archivedAt: null }, orderBy: { id: "asc" } });
  const membership = project ? await prisma.projectMember.findFirst({ where: { projectId: project.id, userId: user?.id ?? 0 }, select: { id: true } }) : null;

  const [activeProjects, myTodos, doneThisMonth, overdue, upcoming] = await Promise.all([
    prisma.project.count({ where: { status: "active", archivedAt: null } }),
    prisma.workPackage.count({
      where: {
        deletedAt: null,
        status: { code: { in: ["in_progress", "blocked", "not_started"] } },
        project: { archivedAt: null },
        ...(membership ? { assigneeId: membership.id } : { assigneeId: -1 }),
      },
    }),
    prisma.workPackage.count({
      where: { deletedAt: null, status: { code: "done" }, completedAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) } },
    }),
    prisma.workPackage.count({ where: { deletedAt: null, dueDate: { lt: new Date() }, status: { code: { not: "done" } } } }),
    prisma.workPackage.findMany({
      where: { deletedAt: null, status: { code: { not: "done" } }, dueDate: { gte: new Date() } },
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
            {new Date().toLocaleDateString("zh-CN")} · 你好，{user?.name} · 当前项目 {project?.name}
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
