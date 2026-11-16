export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentProject } from "@/lib/data/work-packages";
import { listCategories, listThreads, userName } from "@/lib/data/collab";
import { fmtMD } from "@/lib/format";
import { NewThread } from "./new-thread";

export default async function ForumPage({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const sp = await searchParams;
  const project = await currentProject();
  if (!project) return null;
  const [cats, threads] = await Promise.all([listCategories(), listThreads(project.id, sp.cat)]);
  const all = await listThreads(project.id);

  const counts = new Map<string, number>();
  for (const t of all) counts.set(t.category.code, (counts.get(t.category.code) ?? 0) + 1);

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">讨论区 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{all.length} 帖</span></h1>
          <div className="page-sub">公告 / 问题讨论 / 经验分享 · 项目经理可置顶与关闭</div>
        </div>
        <div className="page-actions">
          <NewThread projectId={project.id} categories={cats.map((c) => ({ code: c.code, name: c.name }))} />
        </div>
      </div>

      <div className="toolbar" style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <Link className={`chip${!sp.cat ? " is-on" : ""}`} href="/forum">全部 {all.length}</Link>
        {cats.map((c) => (
          <Link key={c.code} className={`chip${sp.cat === c.code ? " is-on" : ""}`} href={`/forum?cat=${c.code}`}>
            {c.name} {counts.get(c.code) ?? 0}
          </Link>
        ))}
      </div>

      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          {threads.map((t) => (
            <div key={t.id} className="rem-row" style={{ display: "flex", gap: 10, alignItems: "center", padding: "10px 16px", borderBottom: "1px solid var(--line-3)" }}>
              <span className={`badge ${t.pinned ? "badge-amber" : "badge-outline"}`} style={{ flex: "none" }}>{t.pinned ? "置顶" : t.category.name}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <Link className="sm strong" href={`/forum/${t.id}`}>{t.title}</Link>
                <div className="tiny dim">{t._count.posts} 条回复 · 最近 {fmtMD(t.updatedAt)}</div>
              </div>
              {t.closed ? <span className="badge badge-gray">已关闭</span> : null}
            </div>
          ))}
          {threads.length === 0 ? <div className="empty-state"><h3>这个分类还没有帖子</h3><p>发第一帖，把问题或经验记下来。</p></div> : null}
        </div>
      </div>
    </div>
  );
}
