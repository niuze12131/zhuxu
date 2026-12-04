export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentProject } from "@/lib/data/work-packages";
import { regBoard, wpBoard, REG_COLUMNS, WP_COLUMNS } from "@/lib/data/board";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { BoardGrid, type BoardCard } from "./board-dnd";
import { prisma } from "@/lib/db";

export default async function BoardPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const sp = await searchParams;
  const view = sp.view === "reg" ? "reg" : "wp";
  const project = await currentProject();
  if (!project) return null;

  const columns = view === "reg" ? REG_COLUMNS : WP_COLUMNS;
  const data = view === "reg" ? await regBoard(project.id) : await wpBoard(project.id);
  const total = Array.from(data.values()).reduce((n, list) => n + list.length, 0);

  const user = await getSessionUser();
  const membership = user ? await projectRole(user.id, project.id) : null;
  const myMember = membership
    ? await prisma.projectMember.findFirst({ where: { projectId: project.id, userId: user!.id }, select: { id: true } })
    : null;

  // 每张卡是否可拖：PM/管理员可拖全部；成员仅自己负责的
  const cards: Record<string, BoardCard[]> = {};
  for (const col of columns) {
    cards[col.key] = (data.get(col.key) ?? []).map((c) => {
      const movable = c.kind === "wp" && Boolean(
        membership &&
        can(membership.role, "wp.changeStatus", {
          isAdmin: user?.isAdmin,
          isOwner: Boolean(myMember && c.assigneeId === myMember.id),
        }),
      );
      return {
        id: c.id,
        code: c.code,
        title: c.title,
        meta: c.meta,
        due: c.due ? c.due.toISOString() : undefined,
        kind: c.kind,
        href: c.href,
        movable,
      };
    });
  }

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">看板 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{total} 张卡片</span></h1>
          <div className="page-sub">
            {view === "wp" ? "拖动卡片到其他列即可改状态 · 点击卡片查看详情" : "登记事项按台账状态分列（只读） · 点击卡片查看详情"}
          </div>
        </div>
        <div className="page-actions">
          <div className="segmented">
            <Link className={`pager-btn${view === "wp" ? " is-on" : ""}`} href="/board">工作包</Link>
            <Link className={`pager-btn${view === "reg" ? " is-on" : ""}`} href="/board?view=reg">登记事项</Link>
          </div>
        </div>
      </div>

      <BoardGrid columns={columns} cards={cards} draggable={view === "wp"} />
    </div>
  );
}
