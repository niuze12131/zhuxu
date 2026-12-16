export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { getVuln } from "@/lib/data/ledgers";
import { VULN_LEVEL, VULN_STATUS } from "@/lib/domain/labels";
import { fmtYMD, fmtDT } from "@/lib/format";
import { VulnCloseForm } from "./close-form";
import { VulnEditForm } from "./edit-form";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { prisma } from "@/lib/db";
import { ymdCN } from "@/lib/date";

export default async function VulnDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await getVuln(Number(id));
  if (!v) notFound();
  const user = await getSessionUser();
  const membership = user ? await projectRole(user.id, v.projectId) : null;
  const canEdit = Boolean(membership && can(membership.role, "vuln.manage", { isAdmin: user?.isAdmin }));
  const members = canEdit
    ? await prisma.projectMember.findMany({
        where: { projectId: v.projectId },
        orderBy: { id: "asc" },
        select: { id: true, user: { select: { name: true } } },
      })
    : [];
  const lv = VULN_LEVEL[v.level] ?? { label: v.level, badge: "badge-gray" };
  const st = VULN_STATUS[v.status] ?? { label: v.status, badge: "badge-gray" };
  const closed = ["closed", "accepted"].includes(v.status);

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title" style={{ fontSize: 18 }}>
            <Link href="/vulns" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 漏洞登记</Link>
            {v.title}
          </h1>
          <div className="page-sub">
            <span className="mono">{v.code}</span><span className="dim">·</span>
            {v.asset}<span className="dim">·</span>
            发现 {fmtYMD(v.foundAt)}<span className="dim">·</span>
            期限 {fmtYMD(v.dueAt)}
          </div>
        </div>
        <div className="page-actions">
          <span className={`badge ${lv.badge}`}>{lv.label}</span>
          <span className={`badge ${st.badge}`}>{st.label}</span>
          <span className="tiny dim">更新于 {fmtDT(v.updatedAt)}</span>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          {canEdit ? (
            <VulnEditForm
              vuln={{
                id: v.id,
                title: v.title,
                source: v.source,
                asset: v.asset,
                type: v.type,
                level: v.level,
                cvss: v.cvss === null || v.cvss === undefined ? "" : String(v.cvss),
                ownerId: v.ownerId,
                dueAt: ymdCN(v.dueAt),
                plan: v.plan ?? "",
                description: v.description,
              }}
              members={members.map((m) => ({ id: m.id, name: m.user.name }))}
              closed={["closed", "accepted"].includes(v.status)}
            />
          ) : null}
          <div className="card">
            <div className="card-head"><div className="card-title">漏洞描述</div></div>
            <div className="card-body sm" style={{ lineHeight: 1.8, color: "var(--text-2)" }}>{v.description}</div>
          </div>
          <div className="card">
            <div className="card-head"><div className="card-title">整改方案</div></div>
            <div className="card-body sm" style={{ lineHeight: 1.8, color: "var(--text-2)" }}>{v.plan || "尚未填写整改方案。"}</div>
          </div>
          {v.retestResult ? (
            <div className="card">
              <div className="card-head"><div className="card-title">复测结论</div></div>
              <div className="card-body sm" style={{ color: "var(--text-2)" }}>{v.retestResult}</div>
            </div>
          ) : null}
        </div>
        <div className="stack">
          {closed ? (
            <div className="card"><div className="card-body sm dim">该漏洞已关闭；如需变更请新开一条记录。</div></div>
          ) : (
            <VulnCloseForm id={v.id} />
          )}
          <div className="card">
            <div className="card-head"><div className="card-title">处置规则</div></div>
            <div className="card-body sm dim" style={{ lineHeight: 1.9 }}>
              关闭必须填写复测结论（≥ 5 字）；只读观察者不可操作。<br />
              严重与高等级必须在期限内整改，逾期进入提醒中心并置顶。
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
