"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";

/**
 * 原型：看板「流程单页」（仅出图用）。
 * 示例数据取自开发库「滨江智慧园区综合管理平台建设」。
 * 日期为东八区自然日；今天按 2026-12-18 计。
 */
type Status = "not_started" | "in_progress" | "blocked" | "done";
type CardSeed = {
  code: string;
  title: string;
  status: Status;
  due: string;
  assignee: string | null;
  progress: number;
  type: "phase" | "task" | "milestone";
};

const COLUMNS: { key: Status; name: string }[] = [
  { key: "not_started", name: "未开始" },
  { key: "in_progress", name: "进行中" },
  { key: "blocked", name: "阻塞" },
  { key: "done", name: "已完成" },
];

const CARDS: CardSeed[] = [
  // 已完成
  { code: "WP-0100", title: "立项与调研阶段", status: "done", due: "2026-09-12", assignee: "周维", progress: 100, type: "phase" },
  { code: "WP-0101", title: "现场调研与需求访谈", status: "done", due: "2026-08-21", assignee: "周维", progress: 100, type: "task" },
  { code: "WP-0102", title: "需求规格说明书", status: "done", due: "2026-09-08", assignee: null, progress: 100, type: "task" },
  { code: "WP-0103", title: "需求确认评审", status: "done", due: "2026-09-12", assignee: "周维", progress: 100, type: "milestone" },
  { code: "WP-0110", title: "方案设计", status: "done", due: "2026-10-30", assignee: "林岚", progress: 100, type: "phase" },
  { code: "WP-0111", title: "总体架构与接口方案", status: "done", due: "2026-09-25", assignee: "林岚", progress: 100, type: "task" },
  { code: "WP-0120", title: "采购与合同", status: "done", due: "2026-10-28", assignee: "苏昊", progress: 100, type: "phase" },
  { code: "WP-0121", title: "供应商比选", status: "done", due: "2026-10-09", assignee: "苏昊", progress: 100, type: "task" },
  { code: "WP-0122", title: "合同签订与备案", status: "done", due: "2026-10-28", assignee: "苏昊", progress: 100, type: "task" },
  { code: "WP-0903", title: "方案评审材料整理", status: "done", due: "2026-12-09", assignee: null, progress: 100, type: "task" },
  { code: "WP-0904", title: "告警配置-1", status: "done", due: "2026-12-23", assignee: null, progress: 100, type: "task" },
  { code: "WP-0905", title: "告警配置-2", status: "done", due: "2026-12-23", assignee: null, progress: 100, type: "task" },
  { code: "WP-0906", title: "告警配置-3", status: "done", due: "2026-12-23", assignee: null, progress: 100, type: "task" },
  { code: "WP-0907", title: "告警配置-4", status: "done", due: "2026-12-23", assignee: null, progress: 100, type: "task" },
  { code: "WP-0908", title: "告警配置-5", status: "done", due: "2026-12-23", assignee: null, progress: 100, type: "task" },
  // 进行中
  { code: "WP-0112", title: "子系统详细设计", status: "in_progress", due: "2026-10-18", assignee: "林岚", progress: 70, type: "task" },
  { code: "WP-0113", title: "方案冻结评审", status: "in_progress", due: "2026-10-30", assignee: "周维", progress: 0, type: "milestone" },
  { code: "WP-0130", title: "实施与集成", status: "in_progress", due: "2026-12-05", assignee: "陈默", progress: 18, type: "phase" },
  { code: "WP-0132", title: "平台部署与数据迁移", status: "in_progress", due: "2026-11-20", assignee: "陈默", progress: 18, type: "task" },
  { code: "WP-0133", title: "集成联调", status: "in_progress", due: "2026-11-27", assignee: "陈默", progress: 0, type: "task" },
  // 阻塞
  { code: "WP-0131", title: "硬件到货与部署", status: "blocked", due: "2026-11-13", assignee: "陈默", progress: 35, type: "task" },
  // 未开始
  { code: "WP-0140", title: "试运行与验收", status: "not_started", due: "2026-12-31", assignee: "何静", progress: 0, type: "phase" },
  { code: "WP-0141", title: "用户培训", status: "not_started", due: "2026-11-27", assignee: "何静", progress: 0, type: "task" },
  { code: "WP-0142", title: "试运行", status: "not_started", due: "2026-12-18", assignee: "何静", progress: 0, type: "task" },
  { code: "WP-0143", title: "竣工验收", status: "not_started", due: "2026-12-26", assignee: "周维", progress: 0, type: "milestone" },
];

const TODAY_UTC = Date.UTC(2026, 11, 18);

function toUtc(date: string): number {
  const [y, m, d] = date.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** 距今天数：负数=已过期，0=今天 */
function daysUntil(due: string): number {
  return Math.round((toUtc(due) - TODAY_UTC) / 86_400_000);
}

const AVATAR: Record<string, number> = { 周维: 1, 林岚: 2, 陈默: 3, 苏昊: 4, 何静: 5 };

const css = `
.bv-sheet {
  background: var(--paper); border: 1px solid var(--line); border-radius: var(--radius-lg);
  padding: 13px 20px 0; display: flex; flex-direction: column;
  height: calc(100vh - 190px); min-height: 430px;
}
.bv-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; padding: 0 0 12px; }
.bv-search { position: relative; display: inline-flex; align-items: center; }
.bv-search svg { position: absolute; left: 9px; color: var(--text-3); pointer-events: none; }
.bv-search .input { height: 30px; width: 220px; padding-left: 28px; font-size: 12px; }
.bv-select.select { height: 30px; width: 150px; font-size: 12px; padding-top: 0; padding-bottom: 0; }
.bv-check { display: inline-flex; align-items: center; gap: 6px; font-size: 12px; color: var(--text-2); cursor: pointer; }
.bv-check input { accent-color: var(--brand); width: 13px; height: 13px; }
.bv-toolbar-right { margin-left: auto; font-size: 12px; color: var(--text-3); font-variant-numeric: tabular-nums; }

.bv-lanes { display: flex; flex: 1; min-height: 0; border-top: 1px solid var(--line-2); margin: 0 -20px; }
.bv-lane { display: flex; flex-direction: column; min-width: 0; flex: 1; padding: 12px 16px 12px; border-left: 1px solid var(--line-2); min-height: 0; }
.bv-lane:first-child { border-left: 0; }
.bv-lane[data-k="not_started"] { --st: var(--c-muted); }
.bv-lane[data-k="in_progress"] { --st: var(--c-info); }
.bv-lane[data-k="blocked"] { --st: var(--c-late); }
.bv-lane[data-k="done"] { --st: var(--c-done); }
.bv-lane.is-drop { background: color-mix(in srgb, var(--brand) 5%, transparent); }
.bv-lane-head { display: flex; align-items: center; gap: 8px; }
.bv-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--st); flex: none; }
.bv-lane-name { font-size: 13px; font-weight: 650; }
.bv-count { font-size: 11px; color: var(--text-2); background: var(--canvas-2); border-radius: 20px; padding: 1px 7px; line-height: 16px; font-variant-numeric: tabular-nums; }
.bv-share { margin-left: auto; font-size: 11px; color: var(--text-3); font-variant-numeric: tabular-nums; }
.bv-meter { height: 3px; border-radius: 3px; background: var(--canvas-2); overflow: hidden; margin: 8px 0 12px; }
.bv-meter i { display: block; height: 100%; background: var(--st); border-radius: 3px; }
.bv-lane-cards { display: flex; flex-direction: column; gap: 8px; flex: 1; min-height: 0; overflow-y: auto; padding: 0 2px 2px 0; margin-right: -4px; }
.bv-card { position: relative; flex: none; background: var(--paper); border: 1px solid var(--line); border-radius: var(--radius-sm); padding: 9px 11px 8px; transition: border-color .15s, box-shadow .15s; }
.bv-card:hover { border-color: color-mix(in srgb, var(--brand) 40%, var(--line)); box-shadow: var(--shadow-xs); }
.bv-card-link { display: block; color: inherit; text-decoration: none; }
.bv-top { display: flex; align-items: center; gap: 6px; padding-right: 24px; min-height: 18px; }
.bv-code { font-size: 11px; color: var(--text-3); }
.bv-type { height: 18px; font-size: 10.5px; }
.bv-title { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; font-size: 13px; font-weight: 600; line-height: 1.45; margin-top: 6px; color: var(--text); }
.bv-prog { display: flex; align-items: center; gap: 8px; margin-top: 8px; }
.bv-prog-track { flex: 1; height: 3px; border-radius: 3px; background: var(--canvas-2); overflow: hidden; }
.bv-prog-track i { display: block; height: 100%; background: var(--st); border-radius: 3px; }
.bv-prog > span { font-size: 10.5px; color: var(--text-3); font-variant-numeric: tabular-nums; }
.bv-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 8px; }
.bv-who { display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; color: var(--text-2); min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bv-who .avatar { width: 20px; height: 20px; font-size: 10px; flex: none; }
.bv-due { font-size: 11px; color: var(--text-3); white-space: nowrap; font-variant-numeric: tabular-nums; }
.bv-due.is-late { color: var(--red); font-weight: 600; }
.bv-more {
  position: absolute; top: 7px; right: 7px; width: 24px; height: 24px;
  display: grid; place-items: center; border: 0; background: transparent;
  border-radius: var(--radius-xs); color: var(--text-3); cursor: pointer;
}
.bv-more:hover { background: var(--canvas-2); color: var(--text); }
.bv-empty { border: 1px dashed var(--line); border-radius: var(--radius-sm); padding: 18px 10px; text-align: center; color: var(--text-3); font-size: 11.5px; line-height: 1.7; }
.bv-empty span { display: block; font-size: 11px; }

@media (max-width: 900px) {
  .bv-sheet { height: auto; padding: 12px 14px 0; }
  .bv-lanes { overflow-x: auto; margin: 0 -14px; scroll-snap-type: x mandatory; }
  .bv-lane { flex: 0 0 82vw; scroll-snap-align: start; max-height: 70vh; }
  .bv-toolbar-right { margin-left: 0; }
}
`;

export function BoardPreview() {
  const [q, setQ] = useState("");
  const [assignee, setAssignee] = useState("all");
  const [hideDone, setHideDone] = useState(false);

  const assignees = useMemo(
    () => [...new Set(CARDS.map((c) => c.assignee).filter((x): x is string => Boolean(x)))],
    []
  );

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return CARDS.filter((c) => {
      if (needle && !`${c.code} ${c.title}`.toLowerCase().includes(needle)) return false;
      if (assignee === "none") {
        if (c.assignee !== null) return false;
      } else if (assignee !== "all" && c.assignee !== assignee) return false;
      if (hideDone && c.status === "done") return false;
      return true;
    });
  }, [q, assignee, hideDone]);

  const visibleColumns = COLUMNS.filter((c) => !(hideDone && c.key === "done"));
  const total = filtered.length;

  return (
    <>
      <style>{css}</style>
      <div className="bv-sheet">
        <div className="bv-toolbar">
          <label className="bv-search">
            <Icon name="i-search" size={14} />
            <input
              className="input"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="搜索编号或标题…"
              aria-label="搜索编号或标题"
            />
          </label>
          <select
            className="select bv-select"
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
            aria-label="按负责人筛选"
          >
            <option value="all">全部负责人</option>
            {assignees.map((a) => <option key={a} value={a}>{a}</option>)}
            <option value="none">未指派</option>
          </select>
          <label className="bv-check">
            <input type="checkbox" checked={hideDone} onChange={(e) => setHideDone(e.target.checked)} />
            隐藏已完成
          </label>
          <span className="bv-toolbar-right">
            {total === CARDS.length ? `共 ${total} 张` : `筛选后 ${total} / ${CARDS.length} 张`}
          </span>
        </div>

        <div className="bv-lanes">
          {visibleColumns.map((col) => {
            const list = filtered
              .filter((c) => c.status === col.key)
              .sort((a, b) => a.due.localeCompare(b.due) || a.code.localeCompare(b.code));
            const share = total ? (list.length / total) * 100 : 0;

            return (
              <section className="bv-lane" data-k={col.key} key={col.key} aria-label={col.name}>
                <div className="bv-lane-head">
                  <span className="bv-dot" />
                  <span className="bv-lane-name">{col.name}</span>
                  <span className="bv-count">{list.length}</span>
                  <span className="bv-share">{Math.round(share)}%</span>
                </div>
                <div className="bv-meter"><i style={{ width: `${share}%` }} /></div>

                <div className="bv-lane-cards">
                  {list.map((c) => {
                    const days = daysUntil(c.due);
                    const late = c.status !== "done" && days < 0;
                    const dueText =
                      c.status === "done"
                        ? c.due.slice(5)
                        : late
                          ? `${c.due.slice(5)} · 超期 ${-days} 天`
                          : days === 0
                            ? `${c.due.slice(5)} · 今天`
                            : c.due.slice(5);

                    return (
                      <article className="bv-card" key={c.code}>
                        <Link className="bv-card-link" href="/work-packages" draggable={false}>
                          <div className="bv-top">
                            <span className="mono bv-code">{c.code}</span>
                            {c.type !== "task" ? (
                              <span className={`badge bv-type ${c.type === "milestone" ? "badge-amber" : "badge-outline"}`}>
                                {c.type === "milestone" ? "里程碑" : "阶段"}
                              </span>
                            ) : null}
                          </div>
                          <div className="bv-title">{c.title}</div>
                          {c.type !== "milestone" && c.status !== "done" ? (
                            <div className="bv-prog">
                              <div className="bv-prog-track"><i style={{ width: `${c.progress}%` }} /></div>
                              <span>{c.progress}%</span>
                            </div>
                          ) : null}
                          <div className="bv-foot">
                            {c.assignee ? (
                              <span className="bv-who">
                                <span className={`avatar avatar-sm a-${AVATAR[c.assignee] ?? 1}`}>{c.assignee.slice(0, 1)}</span>
                                {c.assignee}
                              </span>
                            ) : (
                              <span className="bv-who dim">未指派</span>
                            )}
                            <span className={`bv-due${late ? " is-late" : ""}`}>{dueText}</span>
                          </div>
                        </Link>
                        <button className="bv-more" type="button" aria-label={`改状态：${c.code}`} title="改状态（也可直接拖动）">
                          <Icon name="i-more" size={14} />
                        </button>
                      </article>
                    );
                  })}
                  {list.length === 0 ? (
                    <div className="bv-empty">暂无卡片<span>把卡片拖到这里即可改状态</span></div>
                  ) : null}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </>
  );
}
