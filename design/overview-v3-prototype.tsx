export const dynamic = "force-dynamic";

import Link from "next/link";

/**
 * 原型：项目概览 v3「项目简报」（仅出图用，确认后落入正式页面）。
 * 示例数据取自开发库「滨江智慧园区综合管理平台建设」。
 */

const STAGES = [
  { name: "立项与调研阶段", dates: "08-03 → 09-12", pct: 100, days: 41, status: "已完成", active: false },
  { name: "方案设计", dates: "09-01 → 10-30", pct: 100, days: 60, status: "已完成", active: false },
  { name: "采购与合同", dates: "09-15 → 10-28", pct: 100, days: 44, status: "已完成", active: false },
  { name: "实施与集成", dates: "10-19 → 12-05", pct: 18, days: 48, status: "进行中", active: true },
  { name: "试运行与验收", dates: "11-23 → 12-31", pct: 0, days: 39, status: "未开始", active: false },
];

const TODO = [
  { tag: "逾期", tone: "is-red", title: "子系统详细设计", meta: "WP-0112 · 林岚 · 截止 10-18", right: "超期 61 天", href: "/work-packages" },
  { tag: "交付物", tone: "is-blue", title: "机房承重评估报告", meta: "已驳回 · 计划 10-30", right: "超期 49 天", href: "/deliverables" },
  { tag: "风险", tone: "is-amber", title: "供应商硬件交付延迟", meta: "严重 · 应对截止 11-06", right: "超期 42 天", href: "/risks" },
  { tag: "逾期", tone: "is-red", title: "硬件到货与部署", meta: "WP-0131 · 陈默 · 截止 11-13", right: "超期 35 天", href: "/work-packages" },
  { tag: "逾期", tone: "is-red", title: "平台部署与数据迁移", meta: "WP-0132 · 陈默 · 截止 11-20", right: "超期 28 天", href: "/work-packages" },
  { tag: "交付物", tone: "is-blue", title: "硬件到货验收单", meta: "待提交 · 计划 11-12", right: "超期 36 天", href: "/deliverables" },
];

const MILESTONES = [
  { name: "需求确认评审", meta: "2026-09-12 · 已完成", dot: "is-done", right: "按期", hot: false },
  { name: "方案冻结评审", meta: "2026-10-30 · 进行中", dot: "is-now", right: "已逾期 49 天", hot: true },
  { name: "竣工验收", meta: "2026-12-26 · 未开始", dot: "", right: "8 天后", hot: false },
];

const ACTIVITY = [
  { by: "周维", color: 1, text: "更新 WP-0113 方案冻结评审 状态：未开始 → 进行中", time: "今天 09:12" },
  { by: "林岚", color: 2, text: "上传附件「详细设计（第三版）.pdf」到 WP-0112", time: "昨天 17:40" },
  { by: "陈默", color: 3, text: "更新 WP-0131 阻塞说明（等待 I-01）", time: "昨天 11:05" },
  { by: "苏昊", color: 4, text: "上传「供应商比选报告」并关闭 WP-0121", time: "12-16 15:22" },
];

const css = `
.ov3 { display: grid; gap: 22px; }
.ov3-sheet {
  background: var(--paper); border: 1px solid var(--line); border-radius: var(--radius-lg);
  padding: 26px 28px 22px; display: grid; gap: 24px;
}
.ov3-hero { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(280px, 1fr); gap: 32px; align-items: start; }
.ov3-hero-main { display: grid; gap: 6px; min-width: 0; }
.ov3-label { font-size: 12px; color: var(--text-3); }
.ov3-big { display: flex; align-items: baseline; gap: 5px; line-height: 1; margin: 2px 0 4px; }
.ov3-big b { font-size: 68px; font-weight: 650; letter-spacing: -0.035em; font-variant-numeric: tabular-nums; }
.ov3-big span { font-size: 22px; font-weight: 600; color: var(--text-3); }
.ov3-big small { font-size: 12px; color: var(--text-3); margin-left: 8px; font-weight: 500; }
.ov3-bar { position: relative; height: 10px; margin: 22px 0 12px; }
.ov3-track { position: absolute; inset: 0; background: var(--canvas-2); border-radius: 6px; overflow: hidden; }
.ov3-fill { position: absolute; left: 0; top: 0; bottom: 0; background: var(--brand); }
.ov3-lag {
  position: absolute; top: 0; bottom: 0;
  background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--red) 42%, transparent) 0 2px, transparent 2px 5px);
}
.ov3-today { position: absolute; top: -5px; bottom: -5px; width: 2px; background: var(--text-2); }
.ov3-today em {
  position: absolute; bottom: calc(100% + 5px); left: 50%; transform: translateX(-50%);
  font-style: normal; font-size: 11px; color: var(--text-2); white-space: nowrap;
}
.ov3-legend { display: flex; flex-wrap: wrap; gap: 6px 16px; align-items: center; font-size: 12px; color: var(--text-3); }
.ov3-legend b { color: var(--text); font-weight: 600; font-variant-numeric: tabular-nums; }
.ov3-legend .is-red { color: var(--red); }
.ov3-statement { font-size: 12px; color: var(--text-3); margin-top: 4px; }
.ov3-statement b { font-weight: 600; }
.ov3-facts { display: grid; gap: 0; border-left: 1px solid var(--line-2); padding-left: 28px; min-width: 0; }
.ov3-fact {
  display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 1px 12px;
  padding: 11px 0; border-bottom: 1px solid var(--line-2); text-decoration: none; color: inherit;
}
.ov3-fact:first-child { padding-top: 1px; }
.ov3-fact:last-child { border-bottom: 0; padding-bottom: 1px; }
.ov3-fact:hover .ov3-fact-v { color: var(--brand); }
.ov3-fact-k { font-size: 12px; color: var(--text-3); align-self: center; }
.ov3-fact-v { font-size: 22px; font-weight: 650; line-height: 1.15; font-variant-numeric: tabular-nums; white-space: nowrap; }
.ov3-fact-v span { font-size: 11px; font-weight: 500; color: var(--text-3); margin-left: 2px; }
.ov3-fact-sub { grid-column: 1 / -1; font-size: 11.5px; color: var(--text-3); }
.ov3-fact-sub .is-red { color: var(--red); font-weight: 600; }
.ov3-section { display: grid; gap: 12px; min-width: 0; }
.ov3-sheet > .ov3-section, .ov3-sheet > .ov3-columns { border-top: 1px solid var(--line-2); padding-top: 22px; }
.ov3-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; }
.ov3-head h2 { margin: 0; font-size: 14px; font-weight: 650; letter-spacing: 0.01em; }
.ov3-links { display: flex; flex-wrap: wrap; gap: 14px; font-size: 12px; }
.ov3-stages { display: flex; gap: 6px; align-items: stretch; }
.ov3-stage {
  display: grid; gap: 5px; align-content: start; padding: 9px 10px 11px; border-radius: var(--radius-sm);
  min-width: 0; text-decoration: none; color: inherit; flex: var(--grow, 1) 1 0;
}
.ov3-stage.is-active { background: color-mix(in srgb, var(--brand) 7%, transparent); }
.ov3-stage:hover:not(.is-active) { background: var(--canvas-2); }
.ov3-stage-top { display: flex; justify-content: space-between; gap: 6px; align-items: baseline; font-size: 11px; color: var(--text-3); font-variant-numeric: tabular-nums; }
.ov3-stage.is-active .ov3-stage-top :last-child { color: var(--text); font-weight: 600; }
.ov3-stage-name { font-size: 13px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ov3-stage-dates { font-size: 11px; color: var(--text-3); font-variant-numeric: tabular-nums; }
.ov3-stage-bar { height: 3px; margin-top: 3px; border-radius: 3px; background: var(--canvas-2); overflow: hidden; }
.ov3-stage-bar i { display: block; height: 100%; background: var(--brand); }
.ov3-stage.is-active .ov3-stage-bar i { background: var(--brand); }
.ov3-columns { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(270px, 1fr); gap: 30px; align-items: start; }
.ov3-col { display: grid; gap: 22px; align-content: start; min-width: 0; }
.ov3-col.is-side { border-left: 1px solid var(--line-2); padding-left: 28px; }
.ov3-todo { display: grid; gap: 0; }
.ov3-todo-row {
  display: grid; grid-template-columns: 54px minmax(0, 1fr) auto; gap: 10px; align-items: baseline;
  padding: 9px 0; border-bottom: 1px solid var(--line-2); text-decoration: none; color: inherit;
}
.ov3-todo-row:last-child { border-bottom: 0; }
.ov3-todo-row:hover .ov3-todo-title { color: var(--brand); }
.ov3-tag { font-size: 11px; font-weight: 600; white-space: nowrap; }
.ov3-tag.is-red { color: var(--red); }
.ov3-tag.is-blue { color: var(--brand); }
.ov3-tag.is-amber { color: var(--c-milestone); }
.ov3-todo-title { font-size: 13px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.ov3-todo-meta { grid-column: 2 / 4; margin-top: -6px; font-size: 11px; color: var(--text-3); }
.ov3-todo-right { font-size: 11px; color: var(--red); font-weight: 600; text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
.ov3-ms { display: grid; gap: 0; }
.ov3-ms-row { display: grid; grid-template-columns: 8px minmax(0, 1fr) auto; gap: 10px; padding: 8px 0; text-decoration: none; color: inherit; align-items: start; }
.ov3-dot { width: 7px; height: 7px; margin-top: 6px; border-radius: 50%; border: 1.5px solid var(--line); }
.ov3-dot.is-done { background: var(--c-done); border-color: var(--c-done); }
.ov3-dot.is-now { background: transparent; border-color: var(--c-milestone); box-shadow: 0 0 0 3px color-mix(in srgb, var(--c-milestone) 22%, transparent); }
.ov3-ms-name { font-size: 12.5px; font-weight: 600; }
.ov3-ms-meta { font-size: 11px; color: var(--text-3); margin-top: 1px; font-variant-numeric: tabular-nums; }
.ov3-ms-right { font-size: 11px; color: var(--text-3); white-space: nowrap; font-variant-numeric: tabular-nums; }
.ov3-ms-right.is-red { color: var(--red); font-weight: 600; }
.ov3-act { display: grid; gap: 10px; }
.ov3-act-row { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px; align-items: start; }
.ov3-act-text { font-size: 12px; color: var(--text-2); line-height: 1.55; }
.ov3-act-text b { color: var(--text); font-weight: 600; }
.ov3-act-time { font-size: 11px; color: var(--text-3); margin-top: 1px; }
.ov3-meta {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px 22px;
  background: var(--canvas-2); border-radius: var(--radius-md); padding: 12px 16px; font-size: 12px; color: var(--text-3);
}
.ov3-meta b { color: var(--text); font-weight: 600; }
.ov3-meta .ov3-push { margin-left: auto; }
@media (max-width: 1100px) {
  .ov3-hero { grid-template-columns: 1fr; gap: 18px; }
  .ov3-facts { grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 18px; border-left: 0; padding-left: 0; border-top: 1px solid var(--line-2); padding-top: 10px; }
  .ov3-fact { border-bottom: 0; padding: 6px 0; }
  .ov3-columns { grid-template-columns: 1fr; gap: 24px; }
  .ov3-col.is-side { border-left: 0; padding-left: 0; border-top: 1px solid var(--line-2); padding-top: 22px; }
}
@media (max-width: 720px) {
  .ov3-sheet { padding: 18px 16px; }
  .ov3-facts { grid-template-columns: 1fr; }
  .ov3-stages { flex-wrap: wrap; }
  .ov3-stage { flex: 1 1 44%; }
  .ov3-big b { font-size: 54px; }
  .ov3-todo-row { grid-template-columns: 48px minmax(0, 1fr); }
  .ov3-todo-right { grid-column: 2; text-align: left; }
  .ov3-todo-meta { grid-column: 2; }
  .ov3-meta .ov3-push { margin-left: 0; }
}
`;

export default function OverviewV3Prototype() {
  return (
    <div>
      <style>{css}</style>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">
            滨江智慧园区综合管理平台建设 <span className="badge badge-blue">进行中</span>{" "}
            <span className="badge badge-amber">有风险</span>
          </h1>
          <div className="page-sub">
            <span className="mono dim">PRJ-2026-011</span><span className="dim">·</span>
            客户 滨江市高新区管委会<span className="dim">·</span>
            2026-08-03 → 2026-12-31<span className="dim">·</span>剩余 <b>13</b> 天
          </div>
        </div>
        <div className="page-actions">
          <Link className="btn btn-ghost btn-sm" href="/gantt">时间线</Link>
          <Link className="btn btn-primary btn-sm" href="/weekly">查看周报</Link>
        </div>
      </div>

      <div className="ov3">
        <div className="ov3-sheet">
          {/* 主视觉：进度 × 时间 双轨 */}
          <section className="ov3-hero" aria-label="整体进度">
            <div className="ov3-hero-main">
              <div className="ov3-label">整体进度 · 按工作包完成数计算</div>
              <div className="ov3-big"><b>60</b><span>%</span><small>15 / 25 个已完成</small></div>
              <div className="ov3-bar" role="img" aria-label="工作包完成 60%，时间已过 91%">
                <div className="ov3-track">
                  <i className="ov3-fill" style={{ width: "60%" }} />
                  <i className="ov3-lag" style={{ left: "60%", width: "31%" }} />
                </div>
                <span className="ov3-today" style={{ left: "91%" }}><em>今天</em></span>
              </div>
              <div className="ov3-legend">
                <span>进行中 <b>5</b></span>
                <span>阻塞 <b>1</b></span>
                <span>逾期 <b className="is-red">8</b></span>
                <span>时间已过 <b>91%</b></span>
              </div>
              <div className="ov3-statement">
                <b className="is-red" style={{ color: "var(--red)" }}>进度落后 31 个百分点</b>，另有 8 项逾期工作待处理。
              </div>
            </div>

            <div className="ov3-facts">
              <Link className="ov3-fact" href="/gantt">
                <span className="ov3-fact-k">里程碑</span>
                <span className="ov3-fact-v">1 <span>/ 3 已完成</span></span>
                <span className="ov3-fact-sub">下一个：方案冻结评审 · <span className="is-red">已逾期 49 天</span></span>
              </Link>
              <Link className="ov3-fact" href="/deliverables">
                <span className="ov3-fact-k">交付物</span>
                <span className="ov3-fact-v">3 <span>/ 10 已验收</span></span>
                <span className="ov3-fact-sub">待提交 5 · 待验收 1 · 已驳回 1</span>
              </Link>
              <Link className="ov3-fact" href="/risks">
                <span className="ov3-fact-k">风险与问题</span>
                <span className="ov3-fact-v">5 <span>条未关闭</span></span>
                <span className="ov3-fact-sub">严重 2 · 高 2 · 中 1</span>
              </Link>
            </div>
          </section>

          {/* 阶段轨道 */}
          <section className="ov3-section">
            <div className="ov3-head">
              <h2>阶段</h2>
              <span className="ov3-links"><span className="tiny dim">条宽 ≈ 工期</span><Link className="tiny" href="/work-packages">全部工作包 →</Link></span>
            </div>
            <div className="ov3-stages">
              {STAGES.map((s) => (
                <Link
                  key={s.name}
                  href="/work-packages"
                  className={`ov3-stage${s.active ? " is-active" : ""}`}
                  style={{ "--grow": s.days } as React.CSSProperties}
                  title={`${s.name} · ${s.dates} · ${s.status} ${s.pct}%`}
                >
                  <span className="ov3-stage-top"><span>{s.status}</span><span>{s.pct}%</span></span>
                  <span className="ov3-stage-name">{s.name}</span>
                  <span className="ov3-stage-dates">{s.dates}</span>
                  <span className="ov3-stage-bar"><i style={{ width: `${s.pct}%` }} /></span>
                </Link>
              ))}
            </div>
          </section>

          {/* 需要处理 + 里程碑/动态 */}
          <div className="ov3-columns">
            <section className="ov3-section">
              <div className="ov3-head">
                <h2>需要处理</h2>
                <span className="ov3-links">
                  <Link className="tiny" href="/work-packages">逾期 8 →</Link>
                  <Link className="tiny" href="/risks">风险 5 →</Link>
                  <Link className="tiny" href="/deliverables">交付物 7 →</Link>
                </span>
              </div>
              <div className="ov3-todo">
                {TODO.map((t) => (
                  <Link className="ov3-todo-row" key={t.tag + t.title} href={t.href}>
                    <span className={`ov3-tag ${t.tone}`}>{t.tag}</span>
                    <span>
                      <span className="ov3-todo-title" style={{ display: "block" }}>{t.title}</span>
                      <span className="ov3-todo-meta" style={{ display: "block" }}>{t.meta}</span>
                    </span>
                    <span className="ov3-todo-right">{t.right}</span>
                  </Link>
                ))}
              </div>
            </section>

            <div className="ov3-col is-side">
              <section className="ov3-section">
                <div className="ov3-head">
                  <h2>里程碑</h2>
                  <span className="ov3-links"><Link className="tiny" href="/gantt">时间线 →</Link></span>
                </div>
                <div className="ov3-ms">
                  {MILESTONES.map((m) => (
                    <Link className="ov3-ms-row" key={m.name} href="/gantt">
                      <span className={`ov3-dot ${m.dot}`} />
                      <span>
                        <span className="ov3-ms-name" style={{ display: "block" }}>{m.name}</span>
                        <span className="ov3-ms-meta" style={{ display: "block" }}>{m.meta}</span>
                      </span>
                      <span className={`ov3-ms-right${m.hot ? " is-red" : ""}`}>{m.right}</span>
                    </Link>
                  ))}
                </div>
              </section>

              <section className="ov3-section">
                <div className="ov3-head"><h2>最近活动</h2></div>
                <div className="ov3-act">
                  {ACTIVITY.map((a) => (
                    <div className="ov3-act-row" key={a.text}>
                      <span className={`avatar avatar-sm a-${a.color}`}>{a.by.slice(0, 1)}</span>
                      <div>
                        <div className="ov3-act-text"><b>{a.by}</b> {a.text}</div>
                        <div className="ov3-act-time">{a.time}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </div>

          {/* 项目档案 */}
          <div className="ov3-meta">
            <span>项目经理 <b>周维</b></span>
            <span>成员 <b>6</b> 人</span>
            <span>可见性 <b>仅成员可见</b></span>
            <span>质保 <b>未进入质保</b></span>
            <Link className="tiny ov3-push" href="/overview/edit">编辑项目 →</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
