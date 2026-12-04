export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { currentProject } from "@/lib/data/work-packages";
import { MeetingForm } from "./form";

export default async function NewMeetingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const project = await currentProject();
  if (!project) redirect("/portfolio");
  const m = await projectRole(user.id, project.id);
  if (!m || !can(m.role, "meeting.manage", { isAdmin: user.isAdmin })) redirect("/meetings?denied=create");

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title"><Link href="/meetings" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 会议</Link>新建会议</h1>
          <div className="page-sub">{project.name} · 可先录入议程，会后在详情页补决议</div>
        </div>
      </div>
      <div className="card form-page" style={{ maxWidth: 760 }}>
        <div className="card-head"><div className="card-title">会议信息</div></div>
        <div className="card-body"><MeetingForm /></div>
      </div>
    </div>
  );
}
