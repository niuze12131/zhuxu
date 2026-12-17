export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { getMeeting } from "@/lib/data/collab";
import { fmtDT } from "@/lib/format";
import { MeetingEditForm } from "./edit-form";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { datetimeLocalCN } from "@/lib/date";

export default async function MeetingDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const m = await getMeeting(Number(id));
  if (!m) notFound();
  const user = await getSessionUser();
  const membership = user ? await projectRole(user.id, m.projectId) : null;
  const editable = Boolean(membership && can(membership.role, "meeting.manage", { isAdmin: user?.isAdmin }));

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title" style={{ fontSize: 18 }}>
            <Link href="/meetings" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 会议</Link>
            {m.title}
          </h1>
          <div className="page-sub">
            {fmtDT(m.startAt)}
            {m.location ? ` · ${m.location}` : ""}
            {m.participants ? ` · 参会人：${m.participants}` : ""}
          </div>
        </div>
      </div>

      <div className="stack">
        <MeetingEditForm
          meeting={{
            id: m.id,
            title: m.title,
            startAt: datetimeLocalCN(m.startAt),
            location: m.location ?? "",
            participants: m.participants ?? "",
            conclusion: m.conclusion ?? "",
          }}
          editable={editable}
        />
      </div>
    </div>
  );
}
