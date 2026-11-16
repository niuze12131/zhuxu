export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";

export default async function WorkloadPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const project = await prisma.project.findFirst({ where: { archivedAt: null }, orderBy: { id: "asc" }, select: { id: true } });
  const m = project ? await projectRole(user.id, project.id) : null;
  if (!m || m.role !== "pm") redirect("/dashboard?denied=workload");

  const members = await prisma.projectMember.findMany({
    where: { projectId: project!.id },
    select: { id: true, role: { select: { name: true } }, user: { select: { name: true } } },
  });
  const load = await prisma.workPackage.groupBy({
    by: ["assigneeId"],
    where: { projectId: project!.id, deletedAt: null, estimatedHours: { not: null } },
    _sum: { estimatedHours: true },
  });
  const byId = new Map(load.map((l) => [l.assigneeId, l._sum.estimatedHours ?? 0]));

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">团队负载</h1>
          <div className="page-sub">仅项目经理可见 · 按预估投入汇总（本版不含实际工时）</div>
        </div>
      </div>
      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          <table className="data">
            <thead><tr><th>成员</th><th>项目角色</th><th className="col-num">预估投入合计</th></tr></thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td>{m.user.name}</td>
                  <td className="sm dim">{m.role.name}</td>
                  <td className="col-num mono">{byId.get(m.id) ?? 0} h</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
