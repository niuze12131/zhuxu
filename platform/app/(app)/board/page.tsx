export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentProject } from "@/lib/data/work-packages";
import { regBoard, wpBoard, REG_COLUMNS, WP_COLUMNS } from "@/lib/data/board";
import { getSessionUser, projectRole } from "@/lib/auth";
import { BoardGrid, type BoardCard } from "./board-dnd";
import { prisma } from "@/lib/db";
import { todayCN } from "@/lib/date";

export default async function BoardPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const sp = await searchParams;
  const view = sp.view === "reg" ? "reg" : "wp";
  const project = await currentProject();
  if (!project) return null;

  const columns = view === "reg" ? REG_COLUMNS : WP_COLUMNS;

  // 当前视图数据 + 两个视图的卡片数（给切换标签用），一次并行取齐
  const [data, wpCount, regCounts] = await Promise.all([
    view === "reg" ? regBoard(project.id) : wpBoard(project.id),
    prisma.workPackage.count({ where: { projectId: project.id, deletedAt: null, code: { startsWith: "WP-" } } }),
    Promise.all([
      prisma.vulnRecord.count({ where: { projectId: project.id, deletedAt: null } }),
      prisma.reqBugRecord.count({ where: { projectId: project.id, deletedAt: null } }),
      prisma.riskDetail.count({ where: { wp: { projectId: project.id, deletedAt: null } } }),
    ]),
  ]);
  const regCount = regCounts.reduce((a, b) => a + b, 0);

  const user = await getSessionUser();
  const membership = user ? await projectRole(user.id, project.id) : null;
  // 项目内项目经理与成员都可拖任意工作包；只读观察者不可
  const canDrag = Boolean(user && (user.isAdmin || membership?.role === "pm" || membership?.role === "member"));

  const cards: Record<string, BoardCard[]> = {};
  for (const col of columns) {
    cards[col.key] = (data.get(col.key) ?? []).map((c) => ({
      id: c.id,
      code: c.code,
      title: c.title,
      meta: c.meta,
      level: c.level,
      due: c.due ? c.due.toISOString() : undefined,
      kind: c.kind,
      href: c.href,
      movable: canDrag && c.kind === "wp",
      assigneeId: c.assigneeId ?? null,
      assigneeName: c.assigneeName ?? null,
      progress: c.progress,
      typeCode: c.typeCode,
    }));
  }

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">看板</h1>
          <div className="page-sub">
            {project.name}
            <span className="dim">·</span>
            {view === "wp" ? "拖动卡片到其他列改状态，或用卡片右上角菜单改状态" : "登记事项按台账状态分列（只读）"}
            <span className="dim">·</span>
            点击卡片查看详情
          </div>
        </div>
        <div className="page-actions">
          <div className="segmented">
            <Link className={`pager-btn${view === "wp" ? " is-on" : ""}`} href="/board">工作包 <b>{wpCount}</b></Link>
            <Link className={`pager-btn${view === "reg" ? " is-on" : ""}`} href="/board?view=reg">登记事项 <b>{regCount}</b></Link>
          </div>
        </div>
      </div>

      <BoardGrid columns={columns} cards={cards} view={view} canDrag={canDrag} today={todayCN()} />
    </div>
  );
}
