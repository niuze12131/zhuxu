export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { getDeliverable } from "@/lib/data/ledgers";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { ymdCN } from "@/lib/date";
import { DeliverableEditForm } from "./edit-form";
import { MaterialsPanel } from "./materials";
import { fmtYMD, fmtDT } from "@/lib/format";
import { DeliverableActions } from "./actions-client";

const STATUS: Record<string, { label: string; badge: string }> = {
  pending: { label: "待提交", badge: "badge-gray" },
  submitted: { label: "待验收", badge: "badge-blue" },
  accepted: { label: "已验收", badge: "badge-green" },
  rejected: { label: "已驳回", badge: "badge-red" },
};

export default async function DeliverableDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await getDeliverable(Number(id));
  if (!d) notFound();
  const user = await getSessionUser();
  const membership = user ? await projectRole(user.id, d.projectId) : null;
  const editable = Boolean(membership && can(membership.role, "acceptance.record", { isAdmin: user?.isAdmin }));
  const [members, wps, docs, linkedDocs] = await Promise.all([
    prisma.projectMember.findMany({ where: { projectId: d.projectId }, orderBy: { id: "asc" }, select: { id: true, user: { select: { name: true } } } }),
    prisma.workPackage.findMany({ where: { projectId: d.projectId, deletedAt: null, code: { startsWith: "WP-" } }, orderBy: { code: "asc" }, select: { id: true, code: true, subject: true } }),
    prisma.document.findMany({ where: { projectId: d.projectId, deletedAt: null }, orderBy: { createdAt: "desc" }, select: { id: true, title: true, category: true } }),
    Promise.resolve(d.documents.map((x) => ({ id: x.document.id, title: x.document.title, category: x.document.category }))),
  ]);
  const linkedIds = new Set(linkedDocs.map((x) => x.id));
  const st = STATUS[d.status] ?? { label: d.status, badge: "badge-gray" };

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title" style={{ fontSize: 18 }}>
            <Link href="/deliverables" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 交付物验收</Link>
            {d.title}
          </h1>
          <div className="page-sub">
            <span className="mono">{d.workPackage.code}</span><span className="dim">·</span>
            {d.workPackage.subject}<span className="dim">·</span>
            应交付 {fmtYMD(d.plannedDate)}
          </div>
        </div>
        <div className="page-actions">
          <span className={`badge ${st.badge}`}>{st.label}</span>
          {d.acceptedAt ? <span className="tiny dim">验收于 {fmtDT(d.acceptedAt)}</span> : null}
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <DeliverableEditForm
            d={{
              id: d.id,
              title: d.title,
              kind: d.kind,
              plannedDate: ymdCN(d.plannedDate),
              ownerId: d.ownerId ?? 0,
              workPackageId: d.workPackageId ?? 0,
            }}
            members={members.map((m) => ({ id: m.id, name: m.user.name }))}
            wps={wps}
            editable={editable}
            accepted={d.status === "accepted"}
          />
          <MaterialsPanel
            deliverableId={d.id}
            linked={linkedDocs}
            candidates={docs.filter((x) => !linkedIds.has(x.id))}
            editable={editable}
            accepted={d.status === "accepted"}
          />
          <div className="card">
            <div className="card-head"><div className="card-title">验收记录</div><div className="right"><span className="tiny dim">{d.records.length} 条</span></div></div>
            <div className="card-body" style={{ padding: d.records.length ? 0 : undefined }}>
              {d.records.length ? (
                <table className="data">
                  <thead><tr><th>验收日期</th><th>结论</th><th>甲方签字</th><th>遗留问题</th></tr></thead>
                  <tbody>
                    {d.records.map((r) => (
                      <tr key={r.id}>
                        <td className="sm">{fmtYMD(r.acceptedAt)}</td>
                        <td><span className={`badge ${r.result === "pass" ? "badge-green" : r.result === "conditional" ? "badge-amber" : "badge-red"}`}>{r.result === "pass" ? "通过" : r.result === "conditional" ? "有条件通过" : "不通过"}</span></td>
                        <td className="sm">{r.signerName ?? "—"}</td>
                        <td className="sm dim">{r.issues ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : <span className="sm dim">尚无验收记录。</span>}
            </div>
          </div>
          {d.rejectReason ? (
            <div className="card"><div className="card-head"><div className="card-title">驳回原因</div></div><div className="card-body sm" style={{ color: "var(--red)" }}>{d.rejectReason}</div></div>
          ) : null}
        </div>
        <div className="stack">
          <DeliverableActions id={d.id} status={d.status} acceptedAt={d.acceptedAt ? fmtYMD(d.acceptedAt) : null} />
          <div className="card">
            <div className="card-head"><div className="card-title">验收规则</div></div>
            <div className="card-body sm dim" style={{ lineHeight: 1.9 }}>
              提交验收 → 项目经理录入验收结果（通过 / 有条件通过 / 不通过）。<br />
              首次「通过」时，项目质保期自动写入：起算 = 验收日，到期 = 验收日 + 12 个月。
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
