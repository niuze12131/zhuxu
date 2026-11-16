export const dynamic = "force-dynamic";

import Link from "next/link";
import { currentProject } from "@/lib/data/work-packages";
import { regBoard, wpBoard, REG_COLUMNS, WP_COLUMNS, type Card } from "@/lib/data/board";
import { fmtMD } from "@/lib/format";
import { advanceStatus } from "./actions";

const KIND_BADGE: Record<Card["kind"], string> = {
  wp: "badge-gray", risk: "badge-amber", vuln: "badge-violet", req: "badge-blue", bug: "badge-violet",
};
const KIND_LABEL: Record<Card["kind"], string> = { wp: "工作包", risk: "风险", vuln: "漏洞", req: "需求", bug: "缺陷" };

export default async function BoardPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const sp = await searchParams;
  const view = sp.view === "reg" ? "reg" : "wp";
  const project = await currentProject();
  if (!project) return null;

  const columns = view === "reg" ? REG_COLUMNS : WP_COLUMNS;
  const data = view === "reg" ? await regBoard(project.id) : await wpBoard(project.id);
  const total = Array.from(data.values()).reduce((n, list) => n + list.length, 0);

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">看板 <span className="badge badge-outline" style={{ fontWeight: 500 }}>{total} 张卡片</span></h1>
          <div className="page-sub">
            {view === "wp" ? "按工作流状态分列 · 点击卡片查看详情" : "登记事项按台账状态分列 · 点击卡片查看详情"}
          </div>
        </div>
        <div className="page-actions">
          <div className="segmented">
            <Link className={`pager-btn${view === "wp" ? " is-on" : ""}`} href="/board">工作包</Link>
            <Link className={`pager-btn${view === "reg" ? " is-on" : ""}`} href="/board?view=reg">登记事项</Link>
          </div>
        </div>
      </div>

      <div className="board board-grid">
        {columns.map((col) => {
          const cards = data.get(col.key) ?? [];
          return (
            <div className="board-col" key={col.key}>
              <div className="board-col-head">
                <span className="name">{col.name}</span>
                <span className="n">{cards.length}</span>
              </div>
              <div className="board-cards">
                {cards.map((c) => (
                  <div key={c.id} className="bcard">
                    <Link href={c.href} style={{ display: "block", textDecoration: "none", color: "inherit" }}>
                    <div className="bcard-top">
                      <span className={`badge ${KIND_BADGE[c.kind]}`} style={{ height: 18 }}>{KIND_LABEL[c.kind]}</span>
                      <span className="bcard-id mono" style={{ marginLeft: "auto" }}>{c.code}</span>
                    </div>
                    <div className="bcard-title" style={{ fontSize: 12.5, lineHeight: 1.5, margin: "6px 0" }}>{c.title}</div>
                    <div className="bcard-foot" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span className="tiny dim">{c.due ? fmtMD(c.due) : "—"}</span>
                      <span className="tiny dim">{c.meta}</span>
                    </div>
                    </Link>
                    {c.kind === "wp" && col.key !== "done" ? (
                      <form action={advanceStatus} style={{ marginTop: 6 }}>
                        <input type="hidden" name="id" value={c.id} />
                        <button className="btn btn-ghost btn-sm" style={{ width: "100%", justifyContent: "center" }} type="submit">
                          推进到「{col.key === "in_progress" ? "已完成" : "进行中"}」
                        </button>
                      </form>
                    ) : null}
                  </div>
                ))}
                {cards.length === 0 ? <div className="tiny dim" style={{ padding: "10px 4px" }}>暂无卡片</div> : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
