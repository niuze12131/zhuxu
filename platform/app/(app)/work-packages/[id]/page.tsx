export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getParentCandidates,
  getWpActivities,
  getWpAssignees,
  getWpAttachments,
  getWpPriorities,
  getWpTimeEntries,
  getWorkPackage,
  getWorkPackageCollab,
} from "@/lib/data/work-packages";
import { fmtDT, fmtMD, fmtYMD } from "@/lib/format";
import { ymdCN } from "@/lib/date";
import { WpEditor } from "./editor";
import { RelationPanel, WatchButton } from "./collab";
import { AttachmentPanel, TimePanel } from "./extras";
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
  const [collab, members, priorities, activities, statuses, attachments, times, parents] = await Promise.all([
    user ? getWorkPackageCollab(wp.id, user.id) : Promise.resolve(null),
    getWpAssignees(wp.projectId),
    getWpPriorities(),
    getWpActivities(wp.id),
    prisma.wpStatus.findMany({ orderBy: { sort: "asc" }, select: { code: true, name: true } }),
    getWpAttachments(wp.id),
    getWpTimeEntries(wp.id, user?.id ?? 0),
    getParentCandidates(wp.projectId, wp.id),
  ]);

  const editable = Boolean(membership && can(membership.role, "wp.edit", { isAdmin: user?.isAdmin }));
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

      <div className="split">
        <div className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">描述</div></div>
            <div className="card-body">
              <p className="sm" style={{ lineHeight: 1.8, color: "var(--text-2)", whiteSpace: "pre-wrap" }}>
                {wp.description || "暂无描述，可在右侧「属性」里补充。"}
              </p>
            </div>
          </div>

          <div className="card">
            <div className="card-head"><div className="card-title">基础信息</div></div>
            <div className="card-body" style={{ padding: 0 }}>
              <table className="data" style={{ fontSize: 12 }}>
                <tbody>
                  <tr><td className="dim" style={{ width: 120 }}>编号</td><td className="mono">{wp.code}</td></tr>
                  <tr><td className="dim">类型</td><td>{wp.type.name}</td></tr>
                  <tr><td className="dim">父工作包</td><td>{wp.parent ? <Link href={`/work-packages/${wp.parent.id}`}>{wp.parent.code} {wp.parent.subject}</Link> : "—"}</td></tr>
                  <tr><td className="dim">状态</td><td>{wp.status.name}</td></tr>
                  <tr><td className="dim">优先级</td><td>{wp.priority?.name ?? "—"}</td></tr>
                  <tr><td className="dim">负责人</td><td>{wp.assignee?.user.name ?? "未指派"}</td></tr>
                  <tr><td className="dim">计划</td><td>{fmtMD(wp.startDate)} → {fmtMD(wp.dueDate)}</td></tr>
                  <tr><td className="dim">预估工时</td><td>{wp.estimatedHours ?? "—"}</td></tr>
                  <tr><td className="dim">完成度</td><td>{wp.progress}%</td></tr>
                  <tr><td className="dim">创建 / 更新</td><td className="sm">{fmtDT(wp.createdAt)} / {fmtDT(wp.updatedAt)}</td></tr>
                </tbody>
              </table>
            </div>
          </div>

          {wp.risk ? (
            <div className="card">
              <div className="card-head"><div className="card-title">关联风险</div></div>
              <div className="card-body sm" style={{ lineHeight: 1.9, color: "var(--text-2)" }}>
                {wp.risk.category === "risk" ? "风险" : "问题"} · 等级 {wp.risk.level}
                {wp.risk.dueDate ? ` · 应对截止 ${fmtMD(wp.risk.dueDate)}` : ""}
                <div className="tiny dim" style={{ marginTop: 4 }}>
                  <Link href="/risks">前往风险登记查看矩阵与应对措施</Link>
                </div>
              </div>
            </div>
          ) : null}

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

        <div className="stack">
          <WpEditor
            wp={{
              id: wp.id,
              subject: wp.subject,
              description: wp.description ?? "",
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
            <RelationPanel
              wpId={wp.id}
              predecessors={collab.predecessors.map((r) => ({ id: r.from.id, code: r.from.code, subject: r.from.subject, status: r.from.status.name }))}
              successors={collab.successors.map((r) => ({ id: r.to.id, code: r.to.code, subject: r.to.subject, status: r.to.status.name }))}
              candidates={collab.candidates}
              editable={editable}
            />
          ) : null}
        </div>
      </div>
    </div>
  );
}
