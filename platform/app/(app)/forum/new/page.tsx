export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { currentProject } from "@/lib/data/work-packages";
import { listCategories } from "@/lib/data/collab";
import { scopedProjectIds } from "@/lib/data/scope";
import { ThreadForm } from "./form";

export default async function NewThreadPage({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const sp = await searchParams;
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const project = await currentProject();
  if (!project) redirect("/portfolio");

  const membership = await projectRole(user.id, project.id);
  if (!membership || !can(membership.role, "forum.post", { isAdmin: user.isAdmin })) redirect("/forum?denied=post");

  const projectIds = await scopedProjectIds(user.id, user.isAdmin);
  const projects = await prisma.project.findMany({ where: { id: { in: projectIds }, archivedAt: null }, orderBy: { id: "asc" }, select: { id: true, name: true } });
  const cats = await listCategories();
  const counts = await prisma.forumThread.groupBy({ by: ["categoryId"], where: { projectId: { in: projectIds } }, _count: { _all: true } });
  const countMap = new Map(counts.map((c) => [c.categoryId, c._count._all]));

  return (
    <div className="form-shell">
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">
            <Link href="/forum" style={{ color: "var(--text-3)", fontSize: 12, marginRight: 8 }}>← 讨论区</Link>
            发新帖
          </h1>
          <div className="page-sub">全部项目 · 公告 / 问题讨论 / 经验分享 · 默认发到当前项目</div>
        </div>
      </div>

      <div className="forum-new-grid">
        <div className="card form-page">
          <div className="card-head"><div className="card-title">帖子内容</div></div>
          <div className="card-body">
            <ThreadForm
              projectId={project.id}
              projects={projects}
              categories={cats.map((c) => ({ code: c.code, name: c.name }))}
              defaultCategory={sp.cat}
            />
          </div>
        </div>

        <aside className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">分类说明</div></div>
            <div className="card-body" style={{ display: "grid", gap: 10 }}>
              {cats.map((c) => (
                <div key={c.code}>
                  <div className="sm strong">{c.name}</div>
                  <div className="tiny dim">
                    {c.code === "notice" ? "项目公告、评审与节点安排" : c.code === "qa" ? "技术问题、联调与排查求助" : "可复用的经验、模板与方法" }
                    <span> · 已有 {countMap.get(c.id) ?? 0} 帖</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="card">
            <div className="card-head"><div className="card-title">发帖建议</div></div>
            <div className="card-body sm dim" style={{ lineHeight: 1.9 }}>
              标题写清楚问题或结论；正文给出背景与已尝试的方案。<br />
              观察者可以看帖，但不能发帖或回复。
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
