export const dynamic = "force-dynamic";

import Link from "next/link";
import { notFound } from "next/navigation";
import { getThread, userName } from "@/lib/data/collab";
import { fmtDT } from "@/lib/format";
import { deleteReply, reply } from "../actions";
import { ThreadManage } from "./manage";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";

const initial = (name: string) => name.trim().slice(0, 1) || "?";

export default async function ThreadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = await getThread(Number(id));
  if (!t) notFound();
  const author = await userName(t.authorId);
  const postAuthors = await Promise.all(t.posts.map((p) => userName(p.authorId)));
  const user = await getSessionUser();
  const membership = user ? await projectRole(user.id, t.projectId) : null;
  const canManage = Boolean(membership && can(membership.role, "forum.manage", { isAdmin: user?.isAdmin }));
  const canPost = Boolean(membership && can(membership.role, "forum.post", { isAdmin: user?.isAdmin }));
  const isAuthor = user?.id === t.authorId;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <div className="forum-crumbs">
            <Link href="/forum">讨论区</Link>
            <span>/</span>
            <span>{t.category.name}</span>
          </div>
          <h1 className="page-title forum-title-main">{t.title}</h1>
          <div className="page-sub">
            {t.pinned ? <span className="badge badge-amber">置顶</span> : null}
            {t.closed ? <span className="badge badge-gray">已关闭</span> : null}
            <span className="dim">·</span>
            {t.posts.length} 条回复
            <span className="dim">·</span>
            创建于 {fmtDT(t.createdAt)}
          </div>
        </div>
      </div>

      <div className="forum-layout">
        <div className="forum-main-col">
          <ThreadManage thread={{ id: t.id, title: t.title, body: t.body, pinned: t.pinned, closed: t.closed }} canManage={canManage} isAuthor={isAuthor} />

          <article className="card forum-post">
            <div className="forum-post-head">
              <span className="forum-avatar">{initial(author)}</span>
              <div className="forum-post-who">
                <div className="sm strong">{author}<span className="badge badge-outline" style={{ marginLeft: 8 }}>楼主</span></div>
                <div className="tiny dim">{fmtDT(t.createdAt)}</div>
              </div>
            </div>
            <div className="forum-body">{t.body}</div>
          </article>

          <div className="forum-reply-head">
            <span>回复</span>
            <b>{t.posts.length}</b>
          </div>

          {t.posts.map((p, i) => (
            <article className="card forum-post" key={p.id}>
              <div className="forum-post-head">
                <span className="forum-avatar is-reply">{initial(postAuthors[i])}</span>
                <div className="forum-post-who">
                  <div className="sm strong">{postAuthors[i]}<span className="tiny dim" style={{ marginLeft: 8 }}>#{i + 2}</span></div>
                  <div className="tiny dim">{fmtDT(p.createdAt)}</div>
                </div>
                {(canManage || user?.id === p.authorId) ? (
                  <form action={deleteReply} className="forum-reply-del">
                    <input type="hidden" name="postId" value={p.id} />
                    <button className="btn btn-ghost btn-sm" type="submit">删除</button>
                  </form>
                ) : null}
              </div>
              <div className="forum-body">{p.body}</div>
            </article>
          ))}

          {t.closed ? (
            <div className="card forum-closed">
              <div className="card-body sm dim">帖子已关闭，不能再回复。如需继续讨论，请联系项目经理重新打开或另开新帖。</div>
            </div>
          ) : canPost ? (
            <div className="card forum-composer">
              <div className="card-head"><div className="card-title">写下回复</div></div>
              <div className="card-body">
                <form action={reply} style={{ display: "grid", gap: 8 }}>
                  <input type="hidden" name="threadId" value={t.id} />
                  <textarea className="input" name="body" rows={4} placeholder="补充信息、给出方案或 @ 相关同事…" />
                  <div className="set-actions">
                    <button className="btn btn-primary btn-sm" type="submit">发布回复</button>
                    <span className="tiny dim">支持多段文字；输入 @姓名 可提及本项目成员，被 @ 的成员会收到站内通知；发布后作者或项目经理可删除。</span>
                  </div>
                </form>
              </div>
            </div>
          ) : (
            <div className="card forum-closed"><div className="card-body sm dim">当前角色只读，不能回复。</div></div>
          )}
        </div>

        <aside className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">帖子信息</div></div>
            <div className="card-body forum-info">
              <div><span>分类</span><b>{t.category.name}</b></div>
              <div><span>楼主</span><b>{author}</b></div>
              <div><span>创建</span><b>{fmtDT(t.createdAt)}</b></div>
              <div><span>最后回复</span><b>{fmtDT(t.updatedAt)}</b></div>
              <div><span>回复</span><b>{t.posts.length} 条</b></div>
              <div><span>状态</span><b>{t.closed ? "已关闭" : "讨论中"}</b></div>
            </div>
          </div>
          <Link className="btn btn-ghost btn-sm" href="/forum">← 返回讨论区</Link>
        </aside>
      </div>
    </div>
  );
}
