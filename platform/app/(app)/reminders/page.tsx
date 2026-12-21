export const dynamic = "force-dynamic";

import Link from "next/link";
import { reminderBucketsForProjects, BUCKET_LABEL, BUCKET_ORDER } from "@/lib/domain/reminders";
import { getSessionUser } from "@/lib/auth";
import { scopedProjectIds } from "@/lib/data/scope";
import { fmtMD } from "@/lib/format";
import { isReminderHidden } from "@/lib/domain/reminders";
import { prisma } from "@/lib/db";
import { ignoreReminder, restoreReminder, snoozeBucket, snoozeMany, snoozeReminder } from "./actions";

const KIND_LABEL: Record<string, string> = {
  milestone: "里程碑", workpackage: "工作包", warranty: "质保", risk: "风险",
  vuln: "漏洞", requirement: "需求", bug: "缺陷", contract: "合同", meeting: "会议",
};

const KIND_BADGE: Record<string, string> = {
  milestone: "badge-outline", workpackage: "badge-blue", warranty: "badge-green",
  risk: "badge-amber", vuln: "badge-violet", requirement: "badge-blue", bug: "badge-violet",
  contract: "badge-gray", meeting: "badge-gray",
};

export default async function RemindersPage({ searchParams }: { searchParams: Promise<{ showIgnored?: string }> }) {
  const sp = await searchParams;
  const showIgnored = sp.showIgnored === "1";
  const user = await getSessionUser();
  const myProjectIds = user ? await scopedProjectIds(user.id, user.isAdmin) : [];
  if (myProjectIds.length === 0) return <div className="empty-state"><h3>还没有项目</h3></div>;

  const { all, buckets } = await reminderBucketsForProjects(myProjectIds);
  const acks = user
    ? await prisma.reminderAck.findMany({
        where: { userId: user.id },
        select: { key: true, ackedAt: true, snoozeUntil: true },
      })
    : [];
  const ackMap = new Map(acks.map((a) => [a.key, { ackedAt: a.ackedAt, snoozeUntil: a.snoozeUntil }]));
  const keyOf = (r: { kind: string; id: string; projectId: number }) => `${r.kind}:${r.projectId}:${r.id}`;
  const now = new Date();
  /** 被「忽略」或「稍后未到期」的条目 */
  const isHidden = (r: { kind: string; id: string; projectId: number }) => isReminderHidden(ackMap.get(keyOf(r)), now);
  const ignoredCount = all.filter((r) => ackMap.get(keyOf(r))?.ackedAt).length;
  const snoozedCount = all.filter((r) => {
    const a = ackMap.get(keyOf(r));
    return a && !a.ackedAt && isReminderHidden(a, now);
  }).length;
  const isVisible = (r: { kind: string; id: string; projectId: number }) => showIgnored || !isHidden(r);
  const overdue = buckets.get("overdue")!.length;
  const today = buckets.get("today")!.length;
  const week = buckets.get("week")!.length;
  const month = buckets.get("month")!.length;

  const kpis = [
    ["已逾期", overdue, "var(--red)"],
    ["今天到期", today, "var(--amber)"],
    ["7 天内", week, "var(--text)"],
    ["30 天内", month, "var(--text)"],
    ["已忽略", ignoredCount, "var(--text-3)"],
  ] as const;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">到期提醒 <span className="badge badge-outline" style={{ fontWeight: 500 }}>共 {all.length} 条</span></h1>
          <div className="page-sub">
            全部项目 · 九类来源实时聚合（不落表）· 逾期置顶 · 基准 {fmtMD(new Date())}
            {ignoredCount ? <> <span className="dim">·</span> 已忽略 {ignoredCount} 条</> : null}
            {snoozedCount ? <> <span className="dim">·</span> 稍后 {snoozedCount} 条</> : null}
          </div>
        </div>
      </div>

      <div className="toolbar" style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <Link className={`chip${!showIgnored ? " is-on" : ""}`} href="/reminders">未忽略</Link>
        <Link className={`chip${showIgnored ? " is-on" : ""}`} href="/reminders?showIgnored=1">全部 {all.length}</Link>
        <span className="tiny dim" style={{ marginLeft: "auto" }}>忽略后不再出现在默认列表，可随时恢复</span>
        <form action={snoozeMany} id="rem-bulk" style={{ display: "flex", alignItems: "center", gap: 6, marginLeft: 12 }}>
          <select name="days" defaultValue="1" aria-label="批量稍后天数" style={{ height: 26, fontSize: 11.5, border: "1px solid var(--line)", borderRadius: "var(--radius-xs)", background: "var(--paper)", color: "var(--text-2)" }}>
            <option value="1">1 天</option>
            <option value="3">3 天</option>
            <option value="7">7 天</option>
          </select>
          <button className="btn btn-ghost btn-sm" type="submit">勾选项稍后</button>
        </form>
      </div>

      <div className="dash-summary mb-3">
        {kpis.map(([label, value, color]) => (
          <div className="dash-kpi" key={label}>
            <div className="kpi-label">{label}</div>
            <div className="kpi-value"><b style={{ color }}>{value}</b><span>条</span></div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-body" style={{ padding: 0 }}>
          {all.length > 0 && all.every((r) => !isVisible(r)) ? (
            <div className="empty-state" style={{ padding: "24px 16px" }}>
              <h3>当前 {all.length} 条都已忽略</h3>
              <p>切到「全部」可以恢复忽略的提醒。</p>
            </div>
          ) : null}
          {BUCKET_ORDER.map((key) => {
            const rows = buckets.get(key)!.filter(isVisible);
            if (!rows.length) return null;
            return (
              <div key={key}>
                <div className={`rem-bucket${key === "overdue" ? " is-overdue" : key === "today" ? " is-today" : ""}`}>
                  <span className="rem-bucket-name">{BUCKET_LABEL[key]}</span>
                  <span className={`badge ${key === "overdue" ? "badge-red" : key === "today" ? "badge-amber" : "badge-outline"}`}>{rows.length}</span>
                  <form action={snoozeBucket} style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6 }}>
                    <input type="hidden" name="bucket" value={key} />
                    <select name="days" defaultValue="1" aria-label={`整组稍后天数 ${BUCKET_LABEL[key]}`} style={{ height: 24, fontSize: 11, border: "1px solid var(--line)", borderRadius: "var(--radius-xs)", background: "var(--paper)", color: "var(--text-2)" }}>
                      <option value="1">1 天</option>
                      <option value="3">3 天</option>
                      <option value="7">7 天</option>
                    </select>
                    <button className="btn btn-ghost btn-sm" type="submit" style={{ height: 24 }}>整组稍后</button>
                  </form>
                </div>
                {rows.map((r) => (
                  <div className="rem-row" key={`${r.kind}-${r.id}`}>
                    {ackMap.get(keyOf(r))?.ackedAt ? <span style={{ width: 13, flex: "none" }} /> : (
                      <input
                        type="checkbox"
                        name="key"
                        value={keyOf(r)}
                        form="rem-bulk"
                        aria-label={`选择提醒 ${r.title}`}
                        style={{ flex: "none", margin: 0 }}
                      />
                    )}
                    <div className={`rem-date${key === "overdue" ? " is-red" : key === "today" ? " is-amber" : ""}`}>
                      <b>{fmtMD(r.due)}</b>
                    </div>
                    <span className={`badge ${KIND_BADGE[r.kind] ?? "badge-gray"}`}>{KIND_LABEL[r.kind] ?? r.kind}</span>
                    <div className="rem-main">
                      <Link className="sm strong" href={r.link}>{r.title}</Link>
                      <div className="tiny dim">{r.id}{r.ownerName ? ` · ${r.ownerName}` : ""}</div>
                    </div>
                    <span className="badge badge-outline rem-project" title={r.projectName}>{r.projectName}</span>
                    <div className="rem-actions">
                      {ackMap.get(keyOf(r))?.ackedAt ? null : (
                        <form action={snoozeReminder} className="rem-snooze">
                          <input type="hidden" name="key" value={keyOf(r)} />
                          <select name="days" defaultValue="1" aria-label="稍后天数">
                            <option value="1">1 天</option>
                            <option value="3">3 天</option>
                            <option value="7">7 天</option>
                          </select>
                          <button className="btn btn-ghost btn-sm" type="submit">稍后</button>
                        </form>
                      )}
                      <form action={ackMap.get(keyOf(r))?.ackedAt ? restoreReminder : ignoreReminder}>
                        <input type="hidden" name="key" value={keyOf(r)} />
                        <button className="btn btn-ghost btn-sm" type="submit" style={{ flex: "none" }}>
                          {ackMap.get(keyOf(r))?.ackedAt ? "恢复" : "忽略"}
                        </button>
                      </form>
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
