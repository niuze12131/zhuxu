export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentProject } from "@/lib/data/work-packages";
import { listCategories, listThreadsForProjects, userName } from "@/lib/data/collab";
import { getSessionUser } from "@/lib/auth";
import { scopedProjectIds } from "@/lib/data/scope";
import { fmtMD } from "@/lib/format";

export default async function ForumPage({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const sp = await searchParams;
  const project = await currentProject();
  const user = await getSessionUser();
  if (!user) return null;
  const projectIds = await scopedProjectIds(user.id, user.isAdmin);
  const [cats, threads, all] = await Promise.all([
    listCategories(),
    listThreadsForProjects(projectIds, sp.cat),
    listThreadsForProjects(projectIds),
  ]);
  const authors = await Promise.all(threads.map((t) => userName(t.authorId)));

  const counts = new Map<string, number>();
  for (const t of all) counts.set(t.category.code, (counts.get(t.category.code) ?? 0) + 1);

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">讨论区 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{all.length} 帖</span></h1>
          <div className="page-sub">全部项目 · 公告 / 问题讨论 / 经验分享 · 项目经理可置顶与关闭</div>
        </div>
        <div className="page-actions">
          <Link className="btn btn-primary btn-sm" href={`/forum/new${sp.cat ? `?cat=${sp.cat}` : ""}`}>发新帖</Link>
        </div>
      </div>

      <div className="toolbar" style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <Link className={`chip${!sp.cat ? " is-on" : ""}`} href="/forum">全部 {all.length}</Link>
        {cats.map((c) => (
          <Link key={c.code} className={`chip${sp.cat === c.code ? " is-on" : ""}`} href={`/forum?cat=${c.code}`}>
            {c.name} {counts.get(c.code) ?? 0}
          </Link>
        ))}
        <span className="tiny dim" style={{ marginLeft: "auto" }}>按置顶与最近回复排序</span>
      </div>

      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          {threads.map((t) => (
            <Link key={t.id} href={`/forum/${t.id}`} className={`forum-row${t.pinned ? " is-pinned" : ""}`}>
              <span className="forum-count">
                <b>{t._count.posts}</b>
                <em>回复</em>
              </span>
              <span className="forum-main">
                <span className="forum-title">
                  {t.pinned ? <span className="badge badge-amber">置顶</span> : null}
                  <span className={`forum-cat cat-${t.category.code}`}>{t.category.name}</span>
                  {t.title}
                  {t.closed ? <span className="badge badge-gray">已关闭</span> : null}
                </span>
                <span className="forum-meta">
                  {authors[threads.indexOf(t)]} · {t.project.name} · {fmtMD(t.updatedAt)} 更新
                </span>
              </span>
              <span className="forum-arrow">→</span>
            </Link>
          ))}
          {threads.length === 0 ? <div className="empty-state"><h3>这个分类还没有帖子</h3><p>发第一帖，把问题或经验记下来。</p><Link className="btn btn-ghost btn-sm" href="/forum/new">发新帖</Link></div> : null}
        </div>
      </div>
    </div>
  );
}
