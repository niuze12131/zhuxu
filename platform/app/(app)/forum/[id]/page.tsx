export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { getThread, userName } from "@/lib/data/collab";
import { fmtDT } from "@/lib/format";
import { reply } from "../actions";

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getThread(Number(id));
  if (!t) notFound();
  const author = await userName(t.authorId);
  const postAuthors = await Promise.all(t.posts.map((p) => userName(p.authorId)));

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title" style={{ fontSize: 18 }}>
            <Link href="/forum" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 讨论区</Link>
            {t.title}
          </h1>
          <div className="page-sub">
            {t.category.name}<span className="dim">·</span>
            {author}<span className="dim">·</span>
            {fmtDT(t.createdAt)}
            {t.pinned ? <><span className="dim">·</span><span className="badge badge-amber">置顶</span></> : null}
          </div>
        </div>
      </div>

      <div className="stack" style={{ display: "grid", gap: 12, maxWidth: 860 }}>
        <div className="card">
          <div className="card-body sm" style={{ lineHeight: 1.9, color: "var(--text-2)", whiteSpace: "pre-wrap" }}>{t.body}</div>
        </div>

        {t.posts.map((p, i) => (
          <div className="card" key={p.id}>
            <div className="card-head">
              <div className="card-title" style={{ fontSize: 12 }}>{postAuthors[i]}</div>
              <div className="right"><span className="tiny dim">{fmtDT(p.createdAt)}</span></div>
            </div>
            <div className="card-body sm" style={{ lineHeight: 1.9, color: "var(--text-2)", whiteSpace: "pre-wrap" }}>{p.body}</div>
          </div>
        ))}

        <div className="card">
          <div className="card-head"><div className="card-title">回复</div></div>
          <div className="card-body">
            <form action={reply} style={{ display: "grid", gap: 8 }}>
              <input type="hidden" name="threadId" value={t.id} />
              <textarea className="input" name="body" rows={3} placeholder="写下你的回复…" />
              <button className="btn btn-primary btn-sm" type="submit" style={{ justifySelf: "start" }}>发布回复</button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
