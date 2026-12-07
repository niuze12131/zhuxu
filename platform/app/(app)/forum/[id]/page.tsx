export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { getThread, userName } from "@/lib/data/collab";
import { fmtDT } from "@/lib/format";
import { deleteReply, reply } from "../actions";
import { ThreadManage } from "./manage";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getThread(Number(id));
  if (!t) notFound();
  const author = await userName(t.authorId);
  const postAuthors = await Promise.all(t.posts.map((p) => userName(p.authorId)));
  const user = await getSessionUser();
  const membership = user ? await projectRole(user.id, t.projectId) : null;
  const canManage = Boolean(membership && can(membership.role, "forum.manage", { isAdmin: user?.isAdmin }));
  const isAuthor = user?.id === t.authorId;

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
            {t.closed ? <><span className="dim">·</span><span className="badge badge-gray">已关闭</span></> : null}
          </div>
          <ThreadManage thread={{ id: t.id, title: t.title, body: t.body, pinned: t.pinned, closed: t.closed }} canManage={canManage} isAuthor={isAuthor} />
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
              <div className="right" style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <span className="tiny dim">{fmtDT(p.createdAt)}</span>
                {(canManage || user?.id === p.authorId) ? (
                  <form action={deleteReply}>
                    <input type="hidden" name="postId" value={p.id} />
                    <button className="btn btn-ghost btn-sm" type="submit">删除</button>
                  </form>
                ) : null}
              </div>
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
