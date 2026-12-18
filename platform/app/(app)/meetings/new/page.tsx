export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { currentProject } from "@/lib/data/work-packages";
import { scopedProjectIds } from "@/lib/data/scope";
import { prisma } from "@/lib/db";
import { MeetingForm } from "./form";

export default async function NewMeetingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const project = await currentProject();
  const projectIds = await scopedProjectIds(user.id, user.isAdmin);
  const projectRows = await prisma.project.findMany({ where: { id: { in: projectIds }, archivedAt: null }, orderBy: { id: "asc" }, select: { id: true, name: true } });
  const memberships = user.isAdmin ? [] : await prisma.projectMember.findMany({ where: { userId: user.id, projectId: { in: projectIds } }, select: { projectId: true, role: { select: { code: true } } } });
  const roleMap = new Map(memberships.map((m) => [m.projectId, m.role.code]));
  const allowed = projectRows.filter((p) => user.isAdmin || (roleMap.has(p.id) && can(roleMap.get(p.id) as Parameters<typeof can>[0], "meeting.manage", { isAdmin: false })));
  if (allowed.length === 0) redirect("/meetings?denied=create");

  return (
    <div className="form-shell">
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title"><Link href="/meetings" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 会议</Link>新建会议</h1>
          <div className="page-sub">选择归属项目 · 会后可在详情页补充会议结论</div>
        </div>
      </div>
      <div className="card form-page">
        <div className="card-head"><div className="card-title">会议信息</div></div>
        <div className="card-body"><MeetingForm projects={allowed} defaultProjectId={project?.id ?? allowed[0].id} /></div>
      </div>
    </div>
  );
}
