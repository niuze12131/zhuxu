export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getParentCandidates,
  getWpActivities,
  getWpAssignees,
  getWpAttachments,
  getWpChildren,
  getWpNotes,
  getWpPriorities,
  getWpTimeEntries,
  getWorkPackage,
  getWorkPackageCollab,
} from "@/lib/data/work-packages";
import { fmtDT, fmtMD, fmtYMD } from "@/lib/format";
import { ymdCN } from "@/lib/date";
import { WpEditor } from "./editor";
import { WatchButton } from "./collab";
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
  const [collab, members, priorities, activities, statuses, attachments, times, parents, notes, children] = await Promise.all([
    user ? getWorkPackageCollab(wp.id, user.id) : Promise.resolve(null),
    getWpAssignees(wp.projectId),
    getWpPriorities(),
    getWpActivities(wp.id),
    prisma.wpStatus.findMany({ orderBy: { sort: "asc" }, select: { code: true, name: true } }),
    getWpAttachments(wp.id),
    getWpTimeEntries(wp.id, user?.id ?? 0),
    getParentCandidates(wp.projectId, wp.id),
    getWpNotes(wp.id, user?.id ?? 0),
    getWpChildren(wp.id),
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
          {editable && !wp.code.startsWith("R-") && !wp.code.startsWith("I-") ? (
            <Link className="btn btn-primary btn-sm" href={`/work-packages/new?parent=${wp.id}`}>新建子工作包</Link>
          ) : null}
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
                {wp.parent ? (
                  <>
                    <span>·</span>
                    <span>父级：<Link href={`/work-packages/${wp.parent.id}`}>{wp.parent.code} {wp.parent.subject}</Link></span>
                  </>
                ) : null}
              </div>

              <WpEditor
                wp={{
                  id: wp.id,
                  subject: wp.subject,
                  statusCode: wp.status.code,
                  priorityCode: wp.priority?.code ?? "",
                  assigneeId: wp.assignee?.id ?? 0,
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
                parentLabel={wp.parent ? `${wp.parent.code} ${wp.parent.subject}` : ""}
                editable={editable}
              />

              {(wp.parent || children.length > 0) ? (
                <div className="embed-block">
                  <div className="embed-head">
                    <span className="card-title">层级关系</span>
                    <span className="tiny dim">
                      {children.length > 0 ? `${children.filter((c) => c.statusCode === "done" || c.progress >= 100).length}/${children.length} 子项完成` : "顶层工作包"}
                    </span>
                  </div>

                  <div className="hier">
                    {wp.parent ? (
                      <>
                        <Link className="hier-node" href={`/work-packages/${wp.parent.id}`}>
                          <div className="tiny dim mono">{wp.parent.code}</div>
                          <div className="sm">{wp.parent.subject}</div>
                        </Link>
                        <div className="hier-link" />
                      </>
                    ) : null}

                    <div className="hier-node is-current">
                      <div className="tiny dim mono">{wp.code}</div>
                      <div className="sm">{wp.subject}</div>
                      <div className="tiny dim">{wp.status.name} · {wp.progress}%</div>
                    </div>

                    {children.length > 0 ? (
                      <>
                        <div className="hier-link" />
                        <div className="hier-children">
                          <span className="hier-bar" style={{ left: `${100 / (2 * children.length)}%`, right: `${100 / (2 * children.length)}%` }} />
                          {children.map((c) => (
                            <Link key={c.id} className="hier-node" href={`/work-packages/${c.id}`}>
                              <div className="tiny dim mono">{c.code}</div>
                              <div className="sm">{c.subject}</div>
                              <div className="tiny dim">
                                {c.statusName} · {c.progress}%
                              </div>
                            </Link>
                          ))}
                        </div>
                      </>
                    ) : null}
                  </div>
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
