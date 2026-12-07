export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { getReqbug } from "@/lib/data/ledgers";
import { REQBUG_STATUS } from "@/lib/domain/labels";
import { fmtYMD, fmtDT } from "@/lib/format";
import { ReqbugCloseForm } from "./close-form";
import { ReqbugEditForm } from "./edit-form";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { prisma } from "@/lib/db";
import { ymdCN } from "@/lib/date";

const SOURCE: Record<string, string> = { client: "甲方", internal: "内部", acceptance: "验收", test: "测试", field: "现场" };

export default async function ReqbugDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await getReqbug(Number(id));
  if (!r) notFound();
  const user = await getSessionUser();
  const membership = user ? await projectRole(user.id, r.projectId) : null;
  const canEdit = Boolean(membership && can(membership.role, "reqbug.manage", { isAdmin: user?.isAdmin }));
  const members = canEdit
    ? await prisma.projectMember.findMany({
        where: { projectId: r.projectId },
        orderBy: { id: "asc" },
        select: { id: true, user: { select: { name: true } } },
      })
    : [];
  const st = REQBUG_STATUS[r.status] ?? { label: r.status, badge: "badge-gray" };
  const isReq = r.kind === "requirement";
  const closed = ["released", "rejected", "closed", "wont_fix"].includes(r.status);
  const level = isReq ? r.priority : r.severity;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title" style={{ fontSize: 18 }}>
            <Link href="/reqbug" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 需求登记</Link>
            {r.title}
          </h1>
          <div className="page-sub">
            <span className="mono">{r.code}</span><span className="dim">·</span>
            {r.module}<span className="dim">·</span>
            来源 {SOURCE[r.source] ?? r.source}
            {r.expectAt ? <><span className="dim">·</span>期望 {fmtYMD(r.expectAt)}</> : null}
          </div>
        </div>
        <div className="page-actions">
          <span className={`badge ${isReq ? "badge-blue" : "badge-violet"}`}>{isReq ? "需求" : "缺陷"}</span>
          <span className={`badge ${st.badge}`}>{st.label}</span>
          <span className="tiny dim">更新于 {fmtDT(r.updatedAt)}</span>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          {canEdit ? (
            <ReqbugEditForm
              rec={{
                id: r.id,
                kind: r.kind,
                title: r.title,
                module: r.module,
                source: r.source,
                level: (r.kind === "requirement" ? r.priority : r.severity) ?? "",
                ownerId: r.ownerId,
                expectAt: r.expectAt ? ymdCN(r.expectAt) : "",
                version: r.version ?? "",
                description: r.description ?? "",
              }}
              members={members.map((m) => ({ id: m.id, name: m.user.name }))}
              closed={closed}
            />
          ) : (
            <div className="card">
              <div className="card-head"><div className="card-title">{isReq ? "需求描述" : "缺陷描述"}</div></div>
              <div className="card-body sm" style={{ lineHeight: 1.8, color: "var(--text-2)" }}>{r.description || "暂无描述。"}</div>
            </div>
          )}
          <div className="card">
            <div className="card-head"><div className="card-title">登记信息</div></div>
            <div className="card-body">
              <div className="acct-row"><span className="acct-k">级别</span><span className="acct-v">{level ?? "—"}</span></div>
              <div className="acct-row"><span className="acct-k">计划版本</span><span className="acct-v mono">{r.version ?? "—"}</span></div>
              <div className="acct-row"><span className="acct-k">期望日期</span><span className="acct-v">{r.expectAt ? fmtYMD(r.expectAt) : "—"}</span></div>
              {r.closedReason ? <div className="acct-row"><span className="acct-k">关闭说明</span><span className="acct-v">{r.closedReason}</span></div> : null}
            </div>
          </div>
        </div>
        <div className="stack">
          {closed ? (
            <div className="card"><div className="card-body sm dim">该记录已关闭；如需变更请新开一条。</div></div>
          ) : (
            <ReqbugCloseForm id={r.id} kind={r.kind} />
          )}
          <div className="card">
            <div className="card-head"><div className="card-title">处置规则</div></div>
            <div className="card-body sm dim" style={{ lineHeight: 1.9 }}>
              需求关闭（已上线）需填计划版本；缺陷关闭需填修复版本与验证结论。<br />
              拒绝 / 不予修复必须填理由。关闭与拒绝仅项目经理可操作。
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
