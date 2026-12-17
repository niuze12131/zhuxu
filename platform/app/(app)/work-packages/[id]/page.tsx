export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound, redirect } from "next/navigation";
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
  getWpWatchState,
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

  // 风险/问题记录不是普通工作包：详情统一跳到风险台账，避免出现无法保存的表单
  if (/^[RI]-/.test(wp.code)) {
    const risk = await prisma.riskDetail.findUnique({ where: { wpId: wp.id }, select: { id: true } });
    if (risk) redirect(`/risks/${risk.id}`);
    notFound();
  }

  const user = await getSessionUser();
  const membership = user ? await projectRole(user.id, wp.projectId) : null;
  const [collab, members, priorities, activities, statuses, types, attachments, times, parents, notes, children] = await Promise.all([
    user ? getWpWatchState(wp.id, user.id) : Promise.resolve(null),
    getWpAssignees(wp.projectId),
    getWpPriorities(),
    getWpActivities(wp.id),
    prisma.wpStatus.findMany({ orderBy: { sort: "asc" }, select: { code: true, name: true } }),
    prisma.wpType.findMany({ orderBy: { sort: "asc" }, select: { code: true, name: true } }),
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
            {wp.startDate && wp.dueDate ? `${fmtYMD(wp.startDate)} → ${fmtYMD(wp.dueDate)}` : "未排期"}
            <span className="dim">·</span>
            负责人 {wp.assignee?.user.name ?? "未指派"}
            <span className="dim">·</span>
            <span className={`badge ${wp.status.code === "done" ? "badge-green" : wp.status.code === "blocked" ? "badge-red" : "badge-blue"}`}>{wp.status.name}</span>
          </div>
        </div>
        <div className="page-actions">
          {editable && !wp.code.startsWith("R-") && !wp.code.startsWith("I-") ? (
            <Link className="btn btn-primary btn-sm" href={`/work-packages/new?parent=${wp.id}`}>{wp.type.code === "phase" ? "在此阶段下新建任务" : "新建子工作包"}</Link>
          ) : null}
          <span className="badge badge-outline">更新于 {fmtDT(wp.updatedAt)}</span>
          {collab ? <WatchButton wpId={wp.id} watching={collab.watching} /> : null}
          {canDelete ? <DeleteWp wpId={wp.id} code={wp.code} childCount={children.length} /> : null}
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
                {wp.type.code === "phase" || children.length > 0 ? (
                  <>
                    <span>·</span>
                    <span>子工作包 {children.length} 条 · 已完成 {children.filter((c) => c.statusCode === "done").length} 条</span>
                  </>
                ) : null}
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
                  typeCode: wp.type.code,
                  parentId: wp.parentId ?? 0,
                  updatedAt: wp.updatedAt.toISOString(),
                }}
                statuses={statuses}
                types={types}
                priorities={priorities.map((p) => ({ code: p.code, name: p.name }))}
                members={members.map((m) => ({ id: m.id, name: m.user.name }))}
                parents={parents}
                parentLabel={wp.parent ? `${wp.parent.code} ${wp.parent.subject}` : ""}
                editable={editable}
                hasChildren={children.length > 0}
              />

              {wp.type.code === "phase" || children.length > 0 ? (
                <div className="embed-block">
                  <div className="embed-head">
                    <span className="card-title">{wp.type.code === "phase" ? "阶段下的任务" : "子工作包"}</span>
                    <span className="tiny dim">
                      {children.length === 0 ? "还没有任务" : `${children.filter((c) => c.statusCode === "done").length}/${children.length} 已完成`}
                    </span>
                  </div>
                  {children.length === 0 ? (
                    <p className="tiny dim" style={{ margin: 0 }}>
                      {wp.type.code === "phase" ? "点右上角「在此阶段下新建任务」，创建的任务会自动挂在当前阶段下。" : "点右上角「新建子工作包」，创建的工作包会自动挂在当前工作包下。"}
                    </p>
                  ) : (
                    <div style={{ display: "grid", gap: 6 }}>
                      {children.map((c) => (
                        <div key={c.id} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                          <span className="mono tiny dim">{c.code}</span>
                          <Link className="sm" href={`/work-packages/${c.id}`} style={{ flex: 1 }}>{c.subject}</Link>
                          <span className={`badge ${c.statusCode === "done" ? "badge-green" : c.statusCode === "blocked" ? "badge-red" : "badge-blue"}`}>{c.statusName}</span>
                          <span className="tiny dim">{c.progress}%</span>
                        </div>
                      ))}
                    </div>
                  )}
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
