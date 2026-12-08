import Link from "next/link";
import { notFound } from "next/navigation";
import { getWorkPackage } from "@/lib/data/work-packages";
import { prisma } from "@/lib/db";
import { fmtYMD, fmtDT } from "@/lib/format";
import { NoteBody } from "@/components/note-body";

/** 列表内浮层预览：?peek=<id>，关闭后回到当前筛选结果 */
export async function PeekDrawer({ id, closeHref }: { id: number; closeHref: string }) {
  const wp = await getWorkPackage(id);
  if (!wp) notFound();

  const notes = await prisma.comment.findMany({ where: { wpId: id }, orderBy: { createdAt: "desc" }, take: 2, select: { id: true, body: true, createdAt: true, authorId: true } });
  const recent = [...notes].reverse();
  const authorIds = notes.map((n) => n.authorId);
  const authorRows = authorIds.length
    ? await prisma.user.findMany({ where: { id: { in: authorIds } }, select: { id: true, name: true } })
    : [];
  const nameOf = new Map(authorRows.map((u) => [u.id, u.name]));

  return (
    <>
      <Link href={closeHref} className="overlay is-open" aria-label="关闭预览" />
      <aside className="drawer is-open peek-drawer" role="dialog" aria-modal="true" aria-label={wp.subject}>
        <div className="peek-head">
          <div className="peek-head-main">
            <div className="peek-eyebrow">
              <span className={`badge ${wp.type.code === "milestone" ? "badge-amber" : "badge-outline"}`}>{wp.type.name}</span>
              <span className="mono tiny dim">{wp.code}</span>
            </div>
            <h2 className="peek-title">{wp.subject}</h2>
            <div className="tiny dim">更新于 {fmtDT(wp.updatedAt)}</div>
          </div>
          <Link href={closeHref} className="icon-btn peek-close" title="关闭">×</Link>
        </div>

        <div className="drawer-body">
          <div className="row mb-3" style={{ flexWrap: "wrap", gap: 6 }}>
            <span className={`badge ${wp.status.code === "done" ? "badge-green" : wp.status.code === "blocked" ? "badge-red" : "badge-blue"}`}>{wp.status.name}</span>
            {wp.priority ? <span className="badge badge-outline">{wp.priority.name}</span> : null}
            <span className="tiny dim">{wp.startDate && wp.dueDate ? `${fmtYMD(wp.startDate)} → ${fmtYMD(wp.dueDate)}` : "未排期"}</span>
          </div>

          <dl className="peek-props">
            <div><dt>负责人</dt><dd>{wp.assignee?.user.name ?? "未指派"}</dd></div>
            <div><dt>完成度</dt><dd>{wp.progress}%</dd></div>
            <div><dt>预估投入</dt><dd>{wp.estimatedHours ? `${wp.estimatedHours} h` : "—"}</dd></div>
            <div><dt>父工作包</dt><dd>{wp.parent ? `${wp.parent.code} ${wp.parent.subject}` : "—"}</dd></div>
            <div><dt>子项 / 交付物</dt><dd>{wp._count.children} / {wp._count.deliverables}</dd></div>
          </dl>

          <section className="peek-section">
            <div className="peek-section-head">
              <span>进展备注</span>
              <span className="tiny dim">{notes.length > 0 ? `最近 ${notes.length} 条` : ""}</span>
            </div>
            {notes.length === 0 ? (
              <p className="tiny dim" style={{ margin: 0 }}>暂无进展备注，可在完整页面里补充。</p>
            ) : (
              <div className="peek-notes">
                {recent.map((n) => (
                  <div className="peek-note" key={n.id}>
                    <NoteBody text={n.body} className="sm" />
                    <div className="tiny dim">{nameOf.get(n.authorId) ?? "—"} · {fmtDT(n.createdAt)}</div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {wp.risk ? (
            <div className="state-error" style={{ marginTop: 12 }}>
              <span>关联{rwp(wp.risk.category)}：等级 {wp.risk.level}{wp.risk.dueDate ? ` · 应对截止 ${fmtYMD(wp.risk.dueDate)}` : ""}</span>
            </div>
          ) : null}
        </div>

        <div className="peek-foot">
          <Link className="btn btn-primary btn-sm" href={`/work-packages/${wp.id}`}>打开完整页面</Link>
          <Link className="btn btn-ghost btn-sm" href={closeHref}>关闭</Link>
        </div>
      </aside>
    </>
  );
}

function rwp(category: string) {
  return category === "issue" ? "问题" : "风险";
}
