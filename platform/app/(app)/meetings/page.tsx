export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentProject } from "@/lib/data/work-packages";
import { listMeetingsForProjects } from "@/lib/data/collab";
import { scopedProjectIds } from "@/lib/data/scope";
import { fmtDT } from "@/lib/format";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";

export default async function MeetingsPage() {
  const project = await currentProject();
  const user = await getSessionUser();
  if (!user) return null;
  const projectIds = await scopedProjectIds(user.id, user.isAdmin);
  const membership = project ? await projectRole(user.id, project.id) : null;
  const canCreate = Boolean(membership && can(membership.role, "meeting.manage", { isAdmin: user.isAdmin }));
  const rows = await listMeetingsForProjects(projectIds);
  const now = new Date();
  const upcoming = rows.filter((m) => new Date(m.startAt) >= now);

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">会议 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{rows.length} 场</span></h1>
          <div className="page-sub">全部项目 · 参会人与会议结论 · 待开 {upcoming.length} 场 · 新建会议归入当前项目</div>
        </div>
        {canCreate ? <div className="page-actions"><Link className="btn btn-primary btn-sm" href="/meetings/new">新建会议</Link></div> : null}
      </div>

      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          <table className="data">
            <thead><tr><th>会议</th><th style={{ width: 200 }}>项目</th><th style={{ width: 150 }}>时间</th><th style={{ width: 100 }}>地点</th><th style={{ width: 160 }}>参会人</th><th>会议结论</th></tr></thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <td><Link className="strong" href={`/meetings/${m.id}`}>{m.title}</Link></td>
                  <td className="sm dim">{m.project.name}</td>
                  <td className="sm dim">{fmtDT(m.startAt)}</td>
                  <td className="sm dim">{m.location ?? "—"}</td>
                  <td className="sm dim">{m.participants ?? "—"}</td>
                  <td className="sm dim" title={m.conclusion ?? ""}>
                    {m.conclusion ? (m.conclusion.length > 40 ? `${m.conclusion.slice(0, 40)}…` : m.conclusion) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
