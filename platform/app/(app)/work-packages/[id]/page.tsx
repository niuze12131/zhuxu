export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { getWorkPackage, getWorkPackageCollab } from "@/lib/data/work-packages";
import { fmtMD, fmtYMD, fmtDT } from "@/lib/format";
import { WpEditor } from "./editor";
import { CommentPanel, RelationPanel, WatchButton } from "./collab";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { DeleteWp } from "./delete-wp";

export default async function WorkPackageDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const wp = await getWorkPackage(Number(id));
  if (!wp) notFound();

  const user = await getSessionUser();
  const membership = user ? await projectRole(user.id, wp.projectId) : null;
  const collab = user ? await getWorkPackageCollab(wp.id, user.id) : null;
  const names = collab ? Object.fromEntries(collab.nameOf) : {};
  const editable = Boolean(membership && can(membership.role, "wp.edit", { isAdmin: user?.isAdmin }));
  const canComment = Boolean(membership && can(membership.role, "comment.create", { isAdmin: user?.isAdmin }));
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
              <p className="sm" style={{ lineHeight: 1.8, color: "var(--text-2)" }}>
                {wp.description || "暂无描述。"}
              </p>
              {wp.risk ? (
                <div className="state-error" style={{ marginTop: 12 }}>
                  <span>该工作包关联风险记录：{wp.risk.category === "risk" ? "风险" : "问题"} · 等级 {wp.risk.level} · 应对截止 {wp.risk.dueDate ? fmtMD(wp.risk.dueDate) : "—"}</span>
                </div>
              ) : null}
            </div>
          </div>
          <div className="card">
            <div className="card-head"><div className="card-title">子项与交付</div></div>
            <div className="card-body sm" style={{ color: "var(--text-2)" }}>
              子工作包 {wp._count.children} · 交付物 {wp._count.deliverables}
            </div>
          </div>
        </div>
        <div className="stack">
          {collab ? (
            <RelationPanel
              wpId={wp.id}
              predecessors={collab.predecessors.map((r) => ({ id: r.from.id, code: r.from.code, subject: r.from.subject, status: r.from.status.name }))}
              successors={collab.successors.map((r) => ({ id: r.to.id, code: r.to.code, subject: r.to.subject, status: r.to.status.name }))}
              candidates={collab.candidates}
              editable={editable}
            />
          ) : null}
          <WpEditor
            id={wp.id}
            statusCode={wp.status.code}
            progress={wp.progress}
            updatedAt={wp.updatedAt.toISOString()}
          />
        </div>
      </div>

      {collab ? (
        <div style={{ marginTop: 12 }}>
          <CommentPanel wpId={wp.id} comments={collab.comments.map((c) => ({ ...c, createdAt: c.createdAt.toISOString() }))} names={names} canComment={canComment} />
        </div>
      ) : null}
    </div>
  );
}
