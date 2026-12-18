export const dynamic = "force-dynamic";

import type { CSSProperties } from "react";
import Link from "next/link";
import { currentProject } from "@/lib/data/work-packages";
import { overview } from "@/lib/data/overview";
import { fmtMD, fmtDT } from "@/lib/format";
import { getSessionUser, projectRole } from "@/lib/auth";
import { isOrgVisible } from "@/lib/data/scope";
import { can } from "@/lib/domain/permissions";
import { diffDaysCN } from "@/lib/date";

const HEALTH: Record<string, { label: string; badge: string }> = {
  normal: { label: "正常", badge: "badge-green" },
  at_risk: { label: "有风险", badge: "badge-amber" },
  critical: { label: "严重", badge: "badge-red" },
};
const PROJECT_STATUS: Record<string, { label: string; badge: string }> = {
  planning: { label: "规划中", badge: "badge-gray" },
  active: { label: "进行中", badge: "badge-blue" },
  paused: { label: "暂停", badge: "badge-amber" },
  delivered: { label: "已交付", badge: "badge-green" },
};
const LEVEL: Record<string, string> = { severe: "严重", high: "高", mid: "中" };
const DELIVERABLE_LABEL: Record<string, string> = {
  pending: "待提交", submitted: "待验收", accepted: "已验收", rejected: "已驳回",
};

type TodoItem = {
  key: string;
  tag: string;
  tone: string;
  title: string;
  meta: string;
  right: string;
  hot: boolean;
  href: string;
  at: number;
};

/** 距截止日：正数=还有 N 天，0=今天，负数=超期 N 天 */
function dueText(now: Date, due: Date | null) {
  if (!due) return { text: "未设截止", hot: false };
  const days = diffDaysCN(now, due);
  if (days > 0) return { text: `${days} 天后`, hot: false };
  if (days === 0) return { text: "今天", hot: true };
  return { text: `超期 ${-days} 天`, hot: true };
}

export default async function OverviewPage() {
  const project = await currentProject();
  if (!project) return null;
  const user = await getSessionUser();
  const membership = user ? await projectRole(user.id, project.id) : null;
  const canEdit = Boolean(membership && can(membership.role, "project.editInfo", { isAdmin: user?.isAdmin }));
  // 组织内公开的项目：非成员也能看，但只读 —— 页头明确告知
  const readOnlyPublic = !membership && (await isOrgVisible(project.id));
  const o = await overview(project.id);
  const health = HEALTH[o.project.health] ?? { label: o.project.health, badge: "badge-gray" };
  const status = PROJECT_STATUS[o.project.status] ?? { label: o.project.status, badge: "badge-gray" };

  const now = new Date();
  const percent = o.total ? Math.round((o.done / o.total) * 100) : 0;
  const spanDays = Math.max(1, diffDaysCN(o.project.startDate, o.project.dueDate));
  const timePercent = Math.max(0, Math.min(100, Math.round((diffDaysCN(o.project.startDate, now) / spanDays) * 100)));
  const remaining = diffDaysCN(now, o.project.dueDate);
  const deviation = percent - timePercent;
  const devText =
    deviation < 0 ? `进度落后 ${-deviation} 个百分点` : deviation > 0 ? `进度领先 ${deviation} 个百分点` : "进度与时间同步";
  const overdueTail = o.overdue > 0 ? `，另有 ${o.overdue} 项逾期工作待处理。` : "，当前没有逾期工作。";

  // 里程碑
  const doneMilestones = o.milestones.filter((m) => m.status.code === "done").length;
  const nextMilestone = o.milestones.find((m) => m.status.code !== "done") ?? null;
  const nextDue = nextMilestone ? dueText(now, nextMilestone.dueDate) : null;

  // 交付物统计
  const dCounts = { pending: 0, submitted: 0, accepted: 0, rejected: 0 };
  for (const g of o.deliverableGroups) {
    if (g.status === "pending") dCounts.pending = g._count._all;
    else if (g.status === "submitted") dCounts.submitted = g._count._all;
    else if (g.status === "accepted") dCounts.accepted = g._count._all;
    else if (g.status === "rejected") dCounts.rejected = g._count._all;
  }
  const delivTotal = dCounts.pending + dCounts.submitted + dCounts.accepted + dCounts.rejected;
  const delivTodo = dCounts.pending + dCounts.submitted + dCounts.rejected;

  // 风险与问题
  const riskCounts = { severe: 0, high: 0, mid: 0 };
  for (const r of o.risks) {
    if (r.level === "severe") riskCounts.severe++;
    else if (r.level === "high") riskCounts.high++;
    else if (r.level === "mid") riskCounts.mid++;
  }
  const riskTotal = o.risks.length;

  // 「需要处理」= 未验收交付物 + 未关闭风险（逾期工作包放到「工作包」清单里展示）
  const todo: TodoItem[] = [];
  for (const d of o.deliverablesTodo) {
    const due = dueText(now, d.plannedDate);
    todo.push({
      key: `d-${d.id}`, tag: "交付物", tone: "is-blue", title: d.title,
      meta: `${DELIVERABLE_LABEL[d.status] ?? d.status} · 计划 ${fmtMD(d.plannedDate)}`,
      right: due.text, hot: due.hot, href: `/deliverables/${d.id}`,
      at: d.plannedDate ? d.plannedDate.getTime() : Number.MAX_SAFE_INTEGER,
    });
  }
  for (const r of o.risks.slice(0, 2)) {
    const due = dueText(now, r.dueDate);
    todo.push({
      key: `r-${r.id}`, tag: r.category === "risk" ? "风险" : "问题", tone: "is-amber", title: r.wp.subject,
      meta: `${LEVEL[r.level] ?? r.level} · ${r.dueDate ? `应对截止 ${fmtMD(r.dueDate)}` : "未设截止"}`,
      right: due.text, hot: due.hot, href: `/risks/${r.id}`,
      at: r.dueDate ? r.dueDate.getTime() : Number.MAX_SAFE_INTEGER,
    });
  }
  const todoList = todo.sort((a, b) => a.at - b.at).slice(0, 6);

  // 在办工作包（未完成的任务）：按截止日期升序（无截止排最后），逾期优先打标签
  const activeWps = o.activeTasks
    .map((t) => {
      const days = t.dueDate ? diffDaysCN(now, t.dueDate) : null;
      const overdue = days !== null && days < 0;
      const tag = overdue ? "逾期" : t.status.code === "blocked" ? "阻塞" : t.status.code === "in_progress" ? "进行中" : "未开始";
      const tone = overdue ? "is-red" : t.status.code === "blocked" ? "is-amber" : t.status.code === "in_progress" ? "is-blue" : "is-muted";
      return { ...t, days, overdue, tag, tone };
    })
    .sort((a, b) => {
      const at = a.dueDate ? a.dueDate.getTime() : Number.MAX_SAFE_INTEGER;
      const bt = b.dueDate ? b.dueDate.getTime() : Number.MAX_SAFE_INTEGER;
      return at - bt || a.code.localeCompare(b.code);
    });
  const activeTotal = activeWps.length;
  const activeWpsTop = activeWps.slice(0, 6);

  // 只有真的有数据的类别才在页面上出现（避免整页空状态）
  const showMilestones = o.milestones.length > 0;
  const showDeliverables = delivTotal > 0;
  const showRisks = riskTotal > 0;
  const hasFacts = showMilestones || showDeliverables || showRisks;
  const hasPhases = o.phases.length > 0;

  // 阶段：进行中的作为当前阶段；没有进行中时取第一个未完成的
  const activePhaseId =
    o.phases.find((p) => p.status.code === "in_progress")?.id ??
    o.phases.find((p) => p.status.code !== "done")?.id ??
    null;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">
            {o.project.name} <span className={`badge ${status.badge}`}>{status.label}</span>{" "}
            <span className={`badge ${health.badge}`}>{health.label}</span>
          </h1>
          <div className="page-sub">
            {readOnlyPublic ? <span className="badge badge-outline" style={{ marginRight: 8 }}>组织内公开 · 只读</span> : null}
            <span className="mono dim">{o.project.code}</span><span className="dim">·</span>
            客户 {o.project.client}<span className="dim">·</span>
            {fmtMD(o.project.startDate)} → {fmtMD(o.project.dueDate)}<span className="dim">·</span>
            {remaining >= 0 ? (
              <>剩余 <b>{remaining}</b> 天</>
            ) : (
              <span style={{ color: "var(--red)" }}>已超期 <b>{Math.abs(remaining)}</b> 天</span>
            )}
          </div>
        </div>
      </div>

      {/* 项目档案：从页面底部移到页头下方（含编辑项目入口） */}
      <div className="ov3-meta">
        <span>项目经理 <b>{o.managerName}</b></span>
        <span>成员 <b>{o.memberCount}</b> 人</span>
        <span>可见性 <b>{o.project.visibility === "org" ? "组织内公开" : "仅成员可见"}</b></span>
        {o.project.warrantyEnd ? (
          <span>质保至 <b>{fmtMD(o.project.warrantyEnd)}</b></span>
        ) : (
          <span>质保 <b>未进入质保</b></span>
        )}
        {canEdit ? <Link className="tiny ov3-push" href="/overview/edit">编辑项目</Link> : null}
      </div>

      <div className="ov3">
        <div className="ov3-sheet">
          {/* 主视觉：进度 × 时间 */}
          <section className={`ov3-hero${hasFacts ? "" : " is-solo"}`} aria-label="整体进度">
            <div className="ov3-hero-main">
              <div className="ov3-label">整体进度 · 按工作包完成数计算</div>
              <div className="ov3-big"><b>{percent}</b><span>%</span><small>{o.done} / {o.total} 个已完成</small></div>
              <div className="ov3-bar" role="img" aria-label={`工作包完成 ${percent}%，时间已过 ${timePercent}%`}>
                <div className="ov3-track">
                  <i className="ov3-fill" style={{ width: `${percent}%` }} />
                  {timePercent > percent ? (
                    <i className="ov3-lag" style={{ left: `${percent}%`, width: `${timePercent - percent}%` }} />
                  ) : null}
                </div>
                <span className="ov3-today" style={{ left: `${timePercent}%` }}><em>今天</em></span>
              </div>
              <div className="ov3-legend">
                <span>进行中 <b>{o.inProgress}</b></span>
                <span>阻塞 <b>{o.blocked}</b></span>
                <span>逾期 <b className="is-red">{o.overdue}</b></span>
                <span>时间已过 <b>{timePercent}%</b></span>
              </div>
              <div className="ov3-statement">
                <b style={deviation < 0 ? { color: "var(--red)" } : undefined}>{devText}</b>{overdueTail}
              </div>
            </div>

            {hasFacts ? (
              <div className="ov3-facts">
                {showMilestones ? (
                  <Link className="ov3-fact" href="/gantt">
                    <span className="ov3-fact-k">里程碑</span>
                    <span className="ov3-fact-v">{doneMilestones} <span>/ {o.milestones.length} 已完成</span></span>
                    <span className="ov3-fact-sub">
                      {nextMilestone ? (
                        <>
                          下一个：{nextMilestone.subject} · <span className={nextDue?.hot ? "is-red" : undefined}>{nextDue?.text}</span>
                        </>
                      ) : "全部里程碑已完成"}
                    </span>
                  </Link>
                ) : null}
                {showDeliverables ? (
                  <Link className="ov3-fact" href="/deliverables">
                    <span className="ov3-fact-k">交付物</span>
                    <span className="ov3-fact-v">{dCounts.accepted} <span>/ {delivTotal} 已验收</span></span>
                    <span className="ov3-fact-sub">
                      待提交 {dCounts.pending} · 待验收 {dCounts.submitted} · 已驳回 {dCounts.rejected}
                    </span>
                  </Link>
                ) : null}
                {showRisks ? (
                  <Link className="ov3-fact" href="/risks">
                    <span className="ov3-fact-k">风险与问题</span>
                    <span className="ov3-fact-v">{riskTotal} <span>条未关闭</span></span>
                    <span className="ov3-fact-sub">
                      严重 {riskCounts.severe} · 高 {riskCounts.high} · 中 {riskCounts.mid}
                    </span>
                  </Link>
                ) : null}
              </div>
            ) : null}
          </section>

          {/* 阶段轨道（只有设置了阶段才显示） */}
          {hasPhases ? (
            <section className="ov3-section">
              <div className="ov3-head">
                <h2>阶段</h2>
                <span className="ov3-links">
                  <span className="tiny dim">条宽 ≈ 工期</span>
                  <Link className="tiny" href="/work-packages">全部工作包 →</Link>
                </span>
              </div>
              <div className="ov3-stages">
                {o.phases.map((p) => {
                  const days = p.startDate && p.dueDate ? Math.max(1, diffDaysCN(p.startDate, p.dueDate)) : 1;
                  return (
                    <Link
                      key={p.id}
                      href="/work-packages"
                      className={`ov3-stage${p.id === activePhaseId ? " is-active" : ""}`}
                      style={{ "--grow": days } as CSSProperties}
                      title={`${p.subject} · ${p.status.name} ${p.progress}%`}
                    >
                      <span className="ov3-stage-top"><span>{p.status.name}</span><span>{p.progress}%</span></span>
                      <span className="ov3-stage-name">{p.subject}</span>
                      <span className="ov3-stage-dates">{fmtMD(p.startDate)} → {fmtMD(p.dueDate)}</span>
                      <span className="ov3-stage-bar"><i style={{ width: `${p.progress}%` }} /></span>
                    </Link>
                  );
                })}
              </div>
            </section>
          ) : null}

          {/* 工作包 / 需要处理 / 里程碑 / 最近活动 */}
          <div className="ov3-columns">
            <div className="ov3-col">
              <section className="ov3-section">
                <div className="ov3-head">
                  <h2>工作包</h2>
                  <span className="ov3-links">
                    <span className="tiny dim">在办 {activeTotal} 条</span>
                    {o.overdue > 0 ? <Link className="tiny" href="/work-packages">逾期 {o.overdue} →</Link> : null}
                    <Link className="tiny" href="/work-packages">全部工作包 →</Link>
                  </span>
                </div>
                {activeWpsTop.length ? (
                  <div className="ov3-jobs">
                    {activeWpsTop.map((t) => (
                      <Link className="ov3-job-row" key={t.id} href={`/work-packages/${t.id}`}>
                        <span className={`ov3-tag ${t.tone}`}>{t.tag}</span>
                        <span className="ov3-job-main">
                          <span className="ov3-job-title">{t.subject}</span>
                          <span className="ov3-job-meta">{t.code} · {t.assignee?.user.name ?? "未指派"}</span>
                        </span>
                        <span className="ov3-job-prog">
                          <span className="ov3-job-track"><i style={{ width: `${t.progress}%` }} /></span>
                          <span>{t.progress}%</span>
                        </span>
                        <span
                          className={`ov3-job-due${t.overdue ? " is-late" : ""}`}
                          title={t.dueDate ? `截止 ${fmtMD(t.dueDate)}` : undefined}
                        >
                          {t.days === null ? "—" : t.overdue ? `超期 ${-t.days} 天` : t.days === 0 ? "今天" : fmtMD(t.dueDate)}
                        </span>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="ov3-empty">
                    {o.total === 0
                      ? "还没有工作包。可在工作包页新建。"
                      : o.done === o.total
                        ? "所有工作包都已完成。"
                        : "没有在办的任务。"}
                  </div>
                )}
              </section>

              {todoList.length ? (
                <section className="ov3-section">
                  <div className="ov3-head">
                    <h2>需要处理</h2>
                    <span className="ov3-links">
                      {riskTotal > 0 ? <Link className="tiny" href="/risks">风险 {riskTotal} →</Link> : null}
                      {delivTodo > 0 ? <Link className="tiny" href="/deliverables">交付物 {delivTodo} →</Link> : null}
                    </span>
                  </div>
                  <div className="ov3-todo">
                    {todoList.map((t) => (
                      <Link className="ov3-todo-row" key={t.key} href={t.href}>
                        <span className={`ov3-tag ${t.tone}`}>{t.tag}</span>
                        <span className="ov3-todo-main">
                          <span className="ov3-todo-title">{t.title}</span>
                          <span className="ov3-todo-meta">{t.meta}</span>
                        </span>
                        <span className={`ov3-todo-right${t.hot ? " is-red" : ""}`}>{t.right}</span>
                      </Link>
                    ))}
                  </div>
                </section>
              ) : null}
            </div>

            <div className="ov3-col is-side">
              {showMilestones ? (
                <section className="ov3-section">
                  <div className="ov3-head">
                    <h2>里程碑</h2>
                    <span className="ov3-links"><Link className="tiny" href="/gantt">时间线 →</Link></span>
                  </div>
                  <div className="ov3-ms">
                    {o.milestones.slice(0, 4).map((m) => {
                      let right: { text: string; hot: boolean };
                      if (m.status.code === "done") {
                        const late = m.completedAt && m.dueDate ? diffDaysCN(m.dueDate, m.completedAt) : 0;
                        right = m.completedAt ? { text: late > 0 ? "超期完成" : "按期", hot: late > 0 } : { text: "已完成", hot: false };
                      } else {
                        right = dueText(now, m.dueDate);
                      }
                      return (
                        <Link className="ov3-ms-row" key={m.id} href={`/work-packages/${m.id}`}>
                          <span className={`ov3-dot${m.status.code === "done" ? " is-done" : m.status.code === "in_progress" ? " is-now" : ""}`} />
                          <span>
                            <span className="ov3-ms-name">{m.subject}</span>
                            <span className="ov3-ms-meta">{fmtMD(m.dueDate)} · {m.status.name}</span>
                          </span>
                          <span className={`ov3-ms-right${right.hot ? " is-red" : ""}`}>{right.text}</span>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              ) : null}

              <section className="ov3-section">
                <div className="ov3-head"><h2>最近活动</h2></div>
                {o.activity.length ? (
                  <div className="ov3-act">
                    {o.activity.map((a, i) => {
                      const name = o.actorName.get(a.actorId) ?? "系统";
                      return (
                        <div className="ov3-act-row" key={a.id}>
                          <span className={`avatar avatar-sm a-${(i % 4) + 1}`}>{name.slice(0, 1)}</span>
                          <div>
                            <div className="ov3-act-text"><b>{name}</b> {a.summary ?? a.action}</div>
                            <div className="ov3-act-time">{fmtDT(a.createdAt)}</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="ov3-empty">暂无动态。</div>
                )}
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
