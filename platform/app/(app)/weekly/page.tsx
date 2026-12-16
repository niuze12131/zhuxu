export const dynamic = "force-dynamic";

import { currentProject } from "@/lib/data/work-packages";
import { prisma } from "@/lib/db";
import { buildWeekly } from "@/lib/domain/weekly";
import { fmtMD } from "@/lib/format";
import { GenerateWeekly } from "./generate";
import { SendWeekly } from "./send";
import { ExportPdf } from "@/components/export-pdf";

const LEVEL: Record<string, string> = { severe: "严重", high: "高", mid: "中" };
const stripImages = (text: string) => text.replace(/!\[[^\]]*\]\([^)]*\)/g, "[图片]");

const wpPath = (x: { code: string; parent: { code: string; subject: string } | null }) =>
  x.parent ? `${x.parent.code} › ${x.code}` : x.code;

export default async function WeeklyPage({ searchParams }: { searchParams: Promise<{ generated?: string; sent?: string }> }) {
  const sp = await searchParams;
  const project = await currentProject();
  if (!project) return null;
  const w = await buildWeekly(project.id);
  const memberCount = await prisma.projectMember.count({ where: { projectId: project.id } });

  const noteGroups = new Map<string, { code: string; parentCode: string | null; subject: string; owner: string | null; completedAt: Date | null; statusName: string; notes: typeof w.notes }>();
  for (const n of w.notes) {
    const g = noteGroups.get(n.wpCode) ?? {
      code: n.wpCode, parentCode: n.parentCode, subject: n.wpSubject, owner: n.owner,
      completedAt: n.completedAt, statusName: n.statusName, notes: [] as typeof w.notes,
    };
    g.notes.push(n);
    noteGroups.set(n.wpCode, g);
  }

  const sections = [
    {
      title: "一、项目概况",
      body: (
        <ul className="sm" style={{ lineHeight: 1.9 }}>
          <li>{w.project.name}（{w.project.code}）· 健康度 <b>{w.project.health === "at_risk" ? "有风险" : w.project.health === "critical" ? "严重" : "正常"}</b></li>
          <li>工作包 {w.total} 条，已完成 {w.done} 条（{w.percent}%），逾期 {w.overdue} 条</li>
          <li>统计区间：{fmtMD(w.range.from)} 至 {fmtMD(w.range.to)} · 基线 v{w.project.baselineVersion}</li>
        </ul>
      ),
    },
    {
      title: "二、本周完成与到期（含子工作包）",
      body: (
        <>
          <p className="sm" style={{ margin: "0 0 2px" }}>本周完成（按完成时间，{w.doneThisWeek.length} 项）：</p>
          {w.doneThisWeek.length ? (
            <ul className="sm" style={{ lineHeight: 1.9 }}>
              {w.doneThisWeek.map((x) => {
                const late = x.completedAt && x.dueDate ? Math.floor((x.completedAt.getTime() - x.dueDate.getTime()) / 86400000) : 0;
                return (
                  <li key={x.code}>
                    <span className="tiny dim">{x.type.name}</span>{" "}
                    <span className="mono dim">{wpPath(x)}</span> {x.subject}
                    <span className="tiny dim">
                      {" · "}负责人 {x.assignee?.user.name ?? "—"}
                      {" · "}完成于 {x.completedAt ? fmtMD(x.completedAt) : "—"}
                      {x.dueDate ? ` · 截止 ${fmtMD(x.dueDate)}` : ""}
                      {late > 0 ? ` · 逾期 ${late} 天完成` : ""}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : <p className="sm dim">本周没有工作包被标记完成。</p>}
          {w.dueThisWeek.length ? (
            <>
              <p className="sm" style={{ margin: "10px 0 2px" }}>本周到期未完成（{w.dueThisWeek.length} 项）：</p>
              <ul className="sm" style={{ lineHeight: 1.9 }}>
                {w.dueThisWeek.map((x) => (
                  <li key={x.code}>
                    <span className="mono dim">{wpPath(x)}</span> {x.subject}（{fmtMD(x.dueDate)}）
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </>
      ),
    },
    {
      title: `三、本周进展备注（${w.notes.length} 条）`,
      body: w.notes.length ? (
        <div style={{ display: "grid", gap: 12 }}>
          {[...noteGroups.values()].map((g) => (
            <div key={g.code} style={{ borderLeft: "2px solid var(--line)", paddingLeft: 10 }}>
              <div className="sm">
                <span className="mono dim">{g.parentCode ? `${g.parentCode} › ${g.code}` : g.code}</span>{" "}
                <b>{g.subject}</b>
                <span className="tiny dim">
                  {" · "}负责人 {g.owner ?? "—"}
                  {" · "}{g.completedAt ? `完成于 ${fmtMD(g.completedAt)}` : `未完成（${g.statusName}）`}
                </span>
              </div>
              {g.notes.map((n) => (
                <div key={n.id} className="week-note-item">
                  <div className="tiny" style={{ color: "var(--text-2)", lineHeight: 1.8, whiteSpace: "pre-wrap" }}>{stripImages(n.body)}</div>
                </div>
              ))}
            </div>
          ))}
        </div>
      ) : <p className="sm dim">本周还没有进展备注。</p>,
    },
    {
      title: "四、下周计划（全部未完成项）",
      body: w.dueNextWeek.length ? (
        <ul className="sm" style={{ lineHeight: 1.9 }}>
          {w.dueNextWeek.map((x) => (
            <li key={x.code}>
              <span className="tiny dim">{x.type.name}</span>{" "}
              <span className="mono dim">{wpPath(x)}</span> {x.subject}（{x.dueDate ? fmtMD(x.dueDate) : "未排期"}）
              {x.timing === "carried" ? <span className="badge badge-amber" style={{ marginLeft: 6 }}>结转</span> : null}
              {x.timing === "later" ? <span className="badge badge-outline" style={{ marginLeft: 6 }}>后续</span> : null}
              {x.timing === "unscheduled" ? <span className="badge badge-gray" style={{ marginLeft: 6 }}>未排期</span> : null}
            </li>
          ))}
        </ul>
      ) : <p className="sm dim">当前没有未完成的工作包。</p>,
    },
    {
      title: "五、风险与问题",
      body: w.risks.length ? (
        <ul className="sm" style={{ lineHeight: 1.9 }}>
          {w.risks.map((r) => (
            <li key={r.id}>
              {r.category === "risk" ? "风险" : "问题"}：{r.wp.subject}
              <span className="dim"> · {LEVEL[r.level] ?? r.level}{r.dueDate ? ` · 应对截止 ${fmtMD(r.dueDate)}` : ""}</span>
            </li>
          ))}
        </ul>
      ) : <p className="sm dim">无未关闭风险。</p>,
    },
    {
      title: "六、需支持",
      body: w.blocked.length ? (
        <ul className="sm" style={{ lineHeight: 1.9 }}>
          {w.blocked.map((x) => <li key={x.code}><span className="mono dim">{x.code}</span> {x.subject}<span className="dim"> · 需协调</span></li>)}
        </ul>
      ) : <p className="sm dim">本周无阻塞事项。</p>,
    },
    {
      title: "七、偏差与提醒",
      body: (
        <ul className="sm" style={{ lineHeight: 1.9 }}>
          {w.deviations.length
            ? w.deviations.map((d) => <li key={d.code}><span className="mono dim">{d.code}</span> {d.subject} · 偏差 {d.days > 0 ? "+" : ""}{d.days} 天</li>)
            : <li className="dim">当前无基线偏差。</li>}
          <li className="dim">提醒：逾期 {w.reminders.overdue} · 今天 {w.reminders.today} · 7 天内 {w.reminders.week}；未关闭漏洞 {w.vulns} · 未关闭需求/缺陷 {w.reqbugs}</li>
        </ul>
      ),
    },
  ];

  return (
    <div className="weekly-print">
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">周报</h1>
          <div className="page-sub">{fmtMD(w.range.from)} — {fmtMD(w.range.to)} · 由项目数据实时生成 · 完成按完成时间，到期/逾期按截止日期</div>
        </div>
        <div className="page-actions">
          <ExportPdf target=".weekly-print" filename={`weekly-${w.project.code}-${new Date().toISOString().slice(0, 10)}.pdf`} />
          <GenerateWeekly projectId={w.project.id} />
          <SendWeekly projectId={w.project.id} memberCount={memberCount} />
        </div>
      </div>

      {sp.generated ? <div className="state-error" style={{ background: "var(--brand-50)", borderColor: "var(--brand-line)", color: "var(--brand-700)" }}><span>已生成周报快照，可在文档库查看。</span></div> : null}
      {sp.sent ? <div className="state-error" style={{ background: "var(--brand-50)", borderColor: "var(--brand-line)", color: "var(--brand-700)" }}><span>周报已发送：已生成快照并通知项目成员（站内消息；配置邮件/IM 后同步进发件箱）。</span></div> : null}

      <div className="split">
        <div className="stack">
          {sections.map((s) => (
            <div className="card" key={s.title}>
              <div className="card-head"><div className="card-title">{s.title}</div></div>
              <div className="card-body">{s.body}</div>
            </div>
          ))}
        </div>
        <div className="stack">
          <div className="card">
            <div className="card-head"><div className="card-title">本期数字</div></div>
            <div className="card-body">
              <div className="acct-row"><span className="acct-k">完成率</span><span className="acct-v">{w.percent}%</span></div>
              <div className="acct-row"><span className="acct-k">本周完成</span><span className="acct-v">{w.doneThisWeek.length} 项</span></div>
              <div className="acct-row"><span className="acct-k">下周重点</span><span className="acct-v">{w.dueNextWeek.length} 项</span></div>
              <div className="acct-row"><span className="acct-k">进展备注</span><span className="acct-v">{w.notes.length} 条</span></div>
              <div className="acct-row"><span className="acct-k">阻塞</span><span className="acct-v">{w.blocked.length} 项</span></div>
              <div className="acct-row"><span className="acct-k">偏差条目</span><span className="acct-v">{w.deviations.length} 条</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
