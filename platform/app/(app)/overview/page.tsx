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

  // 「需要处理」= 逾期任务 + 未验收交付物 + 未关闭风险，按截止时间合并排序
  const todo: TodoItem[] = [];
  for (const t of o.overdueTasks) {
    if (!t.dueDate) continue;
    todo.push({
      key: `t-${t.id}`, tag: "逾期", tone: "is-red", title: t.subject,
      meta: `${t.code} · ${t.assignee?.user.name ?? "未指派"} · 截止 ${fmtMD(t.dueDate)}`,
      right: `超期 ${Math.max(1, -diffDaysCN(now, t.dueDate))} 天`, hot: true,
      href: `/work-packages/${t.id}`, at: t.dueDate.getTime(),
    });
  }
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
          <section className="ov3-hero" aria-label="整体进度">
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

            <div className="ov3-facts">
              <Link className="ov3-fact" href="/gantt">
                <span className="ov3-fact-k">里程碑</span>
                <span className="ov3-fact-v">{doneMilestones} <span>/ {o.milestones.length} 已完成</span></span>
                <span className="ov3-fact-sub">
                  {nextMilestone ? (
                    <>
                      下一个：{nextMilestone.subject} · <span className={nextDue?.hot ? "is-red" : undefined}>{nextDue?.text}</span>
                    </>
                  ) : o.milestones.length ? "全部里程碑已完成" : "还没有里程碑"}
                </span>
              </Link>
              <Link className="ov3-fact" href="/deliverables">
                <span className="ov3-fact-k">交付物</span>
                <span className="ov3-fact-v">{dCounts.accepted} <span>/ {delivTotal} 已验收</span></span>
                <span className="ov3-fact-sub">
                  {delivTotal === 0 ? "暂无交付物" : `待提交 ${dCounts.pending} · 待验收 ${dCounts.submitted} · 已驳回 ${dCounts.rejected}`}
                </span>
              </Link>
              <Link className="ov3-fact" href="/risks">
                <span className="ov3-fact-k">风险与问题</span>
                <span className="ov3-fact-v">{riskTotal} <span>条未关闭</span></span>
                <span className="ov3-fact-sub">
                  {riskTotal === 0 ? "无未关闭的风险与问题" : `严重 ${riskCounts.severe} · 高 ${riskCounts.high} · 中 ${riskCounts.mid}`}
                </span>
              </Link>
            </div>
          </section>

          {/* 阶段轨道 */}
          <section className="ov3-section">
            <div className="ov3-head">
              <h2>阶段</h2>
              <span className="ov3-links">
                {o.phases.length ? <span className="tiny dim">条宽 ≈ 工期</span> : null}
                <Link className="tiny" href="/work-packages">全部工作包 →</Link>
              </span>
            </div>
            {o.phases.length ? (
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
            ) : (
              <div className="ov3-empty">还没有阶段。可在工作包详情里把分组节点的类型设为「阶段」。</div>
            )}
          </section>

          {/* 需要处理 + 里程碑 / 最近活动 */}
          <div className="ov3-columns">
            <section className="ov3-section">
              <div className="ov3-head">
                <h2>需要处理</h2>
                <span className="ov3-links">
                  <Link className="tiny" href="/work-packages">逾期 {o.overdue} →</Link>
                  <Link className="tiny" href="/risks">风险 {riskTotal} →</Link>
                  <Link className="tiny" href="/deliverables">交付物 {delivTodo} →</Link>
                </span>
              </div>
              {todoList.length ? (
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
              ) : (
                <div className="ov3-empty">当前没有需要处理的事项。</div>
              )}
            </section>

            <div className="ov3-col is-side">
              <section className="ov3-section">
                <div className="ov3-head">
                  <h2>里程碑</h2>
                  <span className="ov3-links"><Link className="tiny" href="/gantt">时间线 →</Link></span>
                </div>
                {o.milestones.length ? (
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
                ) : (
                  <div className="ov3-empty">还没有里程碑。可在工作包里把评审、验收等关键节点设为「里程碑」。</div>
                )}
              </section>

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
