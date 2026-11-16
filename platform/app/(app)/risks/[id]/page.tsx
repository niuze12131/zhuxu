export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { getRisk } from "@/lib/data/ledgers";
import { RISK_CATEGORY, RISK_LEVEL, RISK_STATUS } from "@/lib/domain/labels";
import { fmtYMD } from "@/lib/format";

export default async function RiskDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const r = await getRisk(Number(id));
  if (!r) notFound();
  const lv = RISK_LEVEL[r.level] ?? { label: r.level, badge: "badge-gray" };
  const st = RISK_STATUS[r.status] ?? { label: r.status, badge: "badge-gray" };

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title" style={{ fontSize: 18 }}>
            <Link href="/risks" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 风险登记</Link>
            {r.wp.subject}
          </h1>
          <div className="page-sub">
            <span className="mono">{r.wp.code}</span><span className="dim">·</span>
            {RISK_CATEGORY[r.category]}<span className="dim">·</span>
            识别 {fmtYMD(r.raised)}<span className="dim">·</span>
            应对截止 {r.dueDate ? fmtYMD(r.dueDate) : "—"}
          </div>
        </div>
        <div className="page-actions">
          <span className={`badge ${lv.badge}`}>{lv.label}</span>
          <span className={`badge ${st.badge}`}>{st.label}</span>
        </div>
      </div>

      <div className="split">
        <div className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">应对措施</div></div>
            <div className="card-body sm" style={{ lineHeight: 1.8, color: "var(--text-2)" }}>{r.response || "尚未填写应对措施。"}</div>
          </div>
          <div className="card">
            <div className="card-head"><div className="card-title">关联工作包</div></div>
            <div className="card-body">
              <div className="acct-row"><span className="acct-k">工作包</span><span className="acct-v"><Link href={`/work-packages/${r.wp.id}`}>{r.wp.code} {r.wp.subject}</Link></span></div>
              <div className="acct-row"><span className="acct-k">负责人</span><span className="acct-v">{r.wp.assignee?.user.name ?? "—"}</span></div>
            </div>
          </div>
        </div>
        <div className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">定级</div></div>
            <div className="card-body">
              <div className="acct-row"><span className="acct-k">概率</span><span className="acct-v">{r.probability ?? "—"}</span></div>
              <div className="acct-row"><span className="acct-k">影响</span><span className="acct-v">{r.impact ?? "—"}</span></div>
              <div className="acct-row"><span className="acct-k">等级</span><span className="acct-v">{lv.label}</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
