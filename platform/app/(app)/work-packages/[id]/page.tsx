export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getParentCandidates,
  getWpActivities,
  getWpAssignees,
  getWpAttachments,
  getWpNotes,
  getWpPriorities,
  getWpTimeEntries,
  getWorkPackage,
  getWorkPackageCollab,
} from "@/lib/data/work-packages";
import { fmtDT, fmtMD, fmtYMD } from "@/lib/format";
import { ymdCN } from "@/lib/date";
import { WpEditor } from "./editor";
import { RelationPanel, WatchButton } from "./collab";
import { AttachmentPanel, NotePanel, TimePanel } from "./extras";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { DeleteWp } from "./delete-wp";
import { prisma } from "@/lib/db";

export default async function WorkPackageDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const wp = await getWorkPackage(Number(id));
  if (!wp) notFound();

  const user = await getSessionUser();
  const membership = user ? await projectRole(user.id, wp.projectId) : null;
  const [collab, members, priorities, activities, statuses, attachments, times, parents, notes] = await Promise.all([
    user ? getWorkPackageCollab(wp.id, user.id) : Promise.resolve(null),
    getWpAssignees(wp.projectId),
    getWpPriorities(),
    getWpActivities(wp.id),
    prisma.wpStatus.findMany({ orderBy: { sort: "asc" }, select: { code: true, name: true } }),
    getWpAttachments(wp.id),
    getWpTimeEntries(wp.id, user?.id ?? 0),
    getParentCandidates(wp.projectId, wp.id),
    getWpNotes(wp.id, user?.id ?? 0),
  ]);

  // 属性编辑：项目经理与成员可改，只读观察者不可
  const editable = Boolean(membership && (user?.isAdmin || membership.role !== "viewer"));
  const canDelete = Boolean(membership && can(membership.role, "wp.delete", { isAdmin: user?.isAdmin }));

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title" style={{ fontSize: 18 }}>
            <Link href="/work-packages" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 工作包</Link>
            {wp.subject}
          </h1>
          <div className="page-sub">
            <span className="mono">{wp.code}</span>
            <span className="dim">·</span>
            {wp.type.name}
            <span className="dim">·</span>
            {fmtYMD(wp.startDate)} → {fmtYMD(wp.dueDate)}
            <span className="dim">·</span>
            负责人 {wp.assignee?.user.name ?? "未指派"}
            <span className="dim">·</span>
            <span className={`badge ${wp.status.code === "done" ? "badge-green" : wp.status.code === "blocked" ? "badge-red" : "badge-blue"}`}>{wp.status.name}</span>
          </div>
        </div>
        <div className="page-actions">
          <span className="badge badge-outline">更新于 {fmtDT(wp.updatedAt)}</span>
          {collab ? <WatchButton wpId={wp.id} watching={collab.watching} /> : null}
          {canDelete ? <DeleteWp wpId={wp.id} code={wp.code} /> : null}
        </div>
      </div>

      <div className="stack">
          <div className="card">
            <div className="card-head">
              <div className="card-title">基础信息</div>
              <div className="right"><span className="tiny dim">更新于 {fmtDT(wp.updatedAt)}</span></div>
            </div>
            <div className="card-body">
              <div className="kv-row tiny dim" style={{ marginBottom: 12 }}>
                <span className="mono">{wp.code}</span>
                <span>·</span>
                <span>{wp.type.name}</span>
                <span>·</span>
                <span>创建于 {fmtDT(wp.createdAt)}</span>
              </div>

              <WpEditor
                wp={{
                  id: wp.id,
                  subject: wp.subject,
                  statusCode: wp.status.code,
                  priorityCode: wp.priority?.code ?? "",
                  assigneeId: wp.assignee?.id ?? 0,
                  parentId: wp.parent?.id ?? 0,
                  startDate: ymdCN(wp.startDate),
                  dueDate: ymdCN(wp.dueDate),
                  estimatedHours: wp.estimatedHours === null || wp.estimatedHours === undefined ? "" : String(wp.estimatedHours),
                  progress: wp.progress,
                  updatedAt: wp.updatedAt.toISOString(),
                }}
                statuses={statuses}
                priorities={priorities.map((p) => ({ code: p.code, name: p.name }))}
                members={members.map((m) => ({ id: m.id, name: m.user.name }))}
                parents={parents}
                editable={editable}
              />

              {collab ? (
                <div className="embed-block">
                  <RelationPanel
                    wpId={wp.id}
                    predecessors={collab.predecessors.map((r) => ({ id: r.from.id, code: r.from.code, subject: r.from.subject, status: r.from.status.name }))}
                    successors={collab.successors.map((r) => ({ id: r.to.id, code: r.to.code, subject: r.to.subject, status: r.to.status.name }))}
                    candidates={collab.candidates}
                    editable={editable}
                  />
                </div>
              ) : null}
            </div>
          </div>

          <NotePanel
            wpId={wp.id}
            notes={notes}
            canWrite={Boolean(membership && (user?.isAdmin || membership.role !== "viewer"))}
            canDeleteOthers={Boolean(user?.isAdmin || membership?.role === "pm")}
          />

          <AttachmentPanel wpId={wp.id} items={attachments.map((a) => ({ id: a.id, filename: a.filename, size: a.size, createdAt: a.createdAt.toISOString(), uploader: a.uploader }))} editable={editable} today={ymdCN(new Date())} />

          <TimePanel
            wpId={wp.id}
            entries={times}
            estimated={wp.estimatedHours ?? null}
            today={ymdCN(new Date())}
            canDeleteOthers={Boolean(membership && can(membership.role, "member.manage", { isAdmin: user?.isAdmin }))}
          />

          <div className="card">
            <div className="card-head"><div className="card-title">变更记录</div><div className="right"><span className="tiny dim">最近 {activities.length} 条</span></div></div>
            <div className="card-body" style={{ display: "grid", gap: 6 }}>
              {activities.length === 0 ? <span className="sm dim">暂无变更记录。</span> : null}
              {activities.map((a) => (
                <div key={a.id} className="sm" style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
                  <span className="tiny dim" style={{ minWidth: 118 }}>{fmtDT(a.createdAt)}</span>
                  <span style={{ flex: 1 }}>{a.summary ?? a.action}</span>
                  <span className="tiny dim">{a.actorName}</span>
                </div>
              ))}
            </div>
          </div>
      </div>
    </div>
  );
}
