export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentProject } from "@/lib/data/work-packages";
import { listMeetings } from "@/lib/data/collab";
import { fmtDT } from "@/lib/format";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";

export default async function MeetingsPage() {
  const project = await currentProject();
  if (!project) return null;
  const user = await getSessionUser();
  const membership = user ? await projectRole(user.id, project.id) : null;
  const canCreate = Boolean(membership && can(membership.role, "meeting.manage", { isAdmin: user?.isAdmin }));
  const rows = await listMeetings(project.id);
  const now = new Date();
  const upcoming = rows.filter((m) => new Date(m.startAt) >= now);

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">会议 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{rows.length} 场</span></h1>
          <div className="page-sub">议程与决议 · 待开 {upcoming.length} 场</div>
        </div>
        {canCreate ? <div className="page-actions"><Link className="btn btn-primary btn-sm" href="/meetings/new">新建会议</Link></div> : null}
      </div>

      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          <table className="data">
            <thead><tr><th>会议</th><th style={{ width: 150 }}>时间</th><th style={{ width: 100 }}>地点</th><th style={{ width: 70 }} className="col-num">议程</th><th style={{ width: 70 }} className="col-num">决议</th></tr></thead>
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <td><Link className="strong" href={`/meetings/${m.id}`}>{m.title}</Link></td>
                  <td className="sm dim">{fmtDT(m.startAt)}</td>
                  <td className="sm dim">{m.location ?? "—"}</td>
                  <td className="col-num sm">{m._count.items}</td>
                  <td className="col-num sm">{m._count.decisions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
