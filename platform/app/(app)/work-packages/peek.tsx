import Link from "next/link";
import { notFound } from "next/navigation";
import { getWorkPackage } from "@/lib/data/work-packages";
import { fmtYMD, fmtDT } from "@/lib/format";

/** 列表内浮层预览：?peek=<id>，关闭后回到当前筛选结果 */
export async function PeekDrawer({ id, closeHref }: { id: number; closeHref: string }) {
  const wp = await getWorkPackage(id);
  if (!wp) notFound();

  return (
    <>
      <Link href={closeHref} className="overlay is-open" aria-label="关闭预览" />
      <aside className="drawer is-open" role="dialog" aria-modal="true" aria-label={wp.subject}>
        <div className="drawer-head">
          <span className="wp-type-icon">
            <span className={`badge ${wp.type.code === "milestone" ? "badge-amber" : "badge-outline"}`}>{wp.type.name}</span>
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="strong ellipsis">{wp.subject}</div>
            <div className="tiny dim mono">{wp.code} · 更新于 {fmtDT(wp.updatedAt)}</div>
          </div>
          <Link href={closeHref} className="icon-btn" title="关闭">×</Link>
        </div>
        <div className="drawer-body">
          <div className="row mb-3" style={{ flexWrap: "wrap", gap: 6 }}>
            <span className={`badge ${wp.status.code === "done" ? "badge-green" : wp.status.code === "blocked" ? "badge-red" : "badge-blue"}`}>{wp.status.name}</span>
            {wp.priority ? <span className="badge badge-outline">{wp.priority.name}</span> : null}
            <span className="tiny dim">{fmtYMD(wp.startDate)} → {fmtYMD(wp.dueDate)}</span>
          </div>

          <dl className="prop-list">
            <div className="prop"><dt>负责人</dt><dd>{wp.assignee?.user.name ?? "未指派"}</dd></div>
            <div className="prop"><dt>完成度</dt><dd>{wp.progress}%</dd></div>
            <div className="prop"><dt>预估投入</dt><dd>{wp.estimatedHours ? `${wp.estimatedHours} h` : "—"}</dd></div>
            <div className="prop"><dt>子项 / 交付物</dt><dd>{wp._count.children} / {wp._count.deliverables}</dd></div>
          </dl>

          <div className="desc" style={{ marginTop: 12 }}>
            <strong>描述</strong>
            <p className="sm" style={{ marginTop: 4, lineHeight: 1.8, color: "var(--text-2)" }}>{wp.description || "暂无描述。"}</p>
          </div>

          {wp.risk ? (
            <div className="state-error" style={{ marginTop: 12 }}>
              <span>关联{rwp( wp.risk.category)}：等级 {wp.risk.level}{wp.risk.dueDate ? ` · 应对截止 ${fmtYMD(wp.risk.dueDate)}` : ""}</span>
            </div>
          ) : null}

          <div className="row" style={{ gap: 8, marginTop: 16 }}>
            <Link className="btn btn-primary btn-sm" href={`/work-packages/${wp.id}`}>打开完整页面</Link>
            <Link className="btn btn-ghost btn-sm" href={closeHref}>关闭</Link>
          </div>
        </div>
      </aside>
    </>
  );
}

function rwp(category: string) {
  return category === "issue" ? "问题" : "风险";
}
