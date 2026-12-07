export const dynamic = "force-dynamic";

import Link from "next/link";
import { redirect } from "next/navigation";
import { currentProject } from "@/lib/data/work-packages";
import { reminderBuckets, BUCKET_LABEL, BUCKET_ORDER } from "@/lib/domain/reminders";
import { getSessionUser, projectRole } from "@/lib/auth";
import { scopedProjectIds } from "@/lib/data/scope";
import { fmtMD } from "@/lib/format";
import { prisma } from "@/lib/db";
import { ignoreReminder, restoreReminder } from "./actions";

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
  const project = await currentProject();
  if (!project) return <div className="empty-state"><h3>还没有项目</h3></div>;

  // 只有项目成员（或平台管理员）能看该项目的提醒
  const membership = user ? await projectRole(user.id, project.id) : null;
  const myProjectIds = user ? await scopedProjectIds(user.id, user.isAdmin) : [];
  if (!membership || !myProjectIds.includes(project.id)) redirect("/dashboard?denied=reminders");

  const { all, buckets } = await reminderBuckets(project.id);
  const acks = user
    ? await prisma.reminderAck.findMany({ where: { userId: user.id }, select: { key: true, ackedAt: true } })
    : [];
  const ackMap = new Map(acks.map((a) => [a.key, a.ackedAt]));
  const keyOf = (r: { kind: string; id: string }) => `${r.kind}:${r.id}`;
  const ignoredCount = all.filter((r) => ackMap.has(keyOf(r))).length;
  const isVisible = (r: { kind: string; id: string }) => showIgnored || !ackMap.has(keyOf(r));
  const overdue = buckets.get("overdue")!.length;
  const today = buckets.get("today")!.length;
  const week = buckets.get("week")!.length;
  const month = buckets.get("month")!.length;

  const kpis = [
    ["已逾期", overdue, "var(--red)"],
    ["今天到期", today, "var(--amber)"],
    ["7 天内", week, "var(--text)"],
    ["30 天内", month, "var(--text)"],
  ] as const;

  return (
    <div>
      <div className="page-head">
        <div className="titles">
          <h1 className="page-title">到期提醒 <span className="badge badge-outline" style={{ fontWeight: 500 }}>共 {all.length} 条</span></h1>
          <div className="page-sub">
            九类来源实时聚合（不落表）· 逾期置顶 · 基准 {fmtMD(new Date())}
            {ignoredCount ? <> <span className="dim">·</span> 已忽略 {ignoredCount} 条</> : null}
          </div>
        </div>
      </div>

      <div className="toolbar" style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <Link className={`chip${!showIgnored ? " is-on" : ""}`} href="/reminders">未忽略</Link>
        <Link className={`chip${showIgnored ? " is-on" : ""}`} href="/reminders?showIgnored=1">全部 {all.length}</Link>
        <span className="tiny dim" style={{ marginLeft: "auto" }}>忽略后不再出现在默认列表，可随时恢复</span>
      </div>

      <div className="grid-4 mb-3">
        {kpis.map(([label, value, color]) => (
          <div className="card kpi" key={label}>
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
                </div>
                {rows.map((r) => (
                  <div className="rem-row" key={`${r.kind}-${r.id}`}>
                    <div className={`rem-date${key === "overdue" ? " is-red" : key === "today" ? " is-amber" : ""}`}>
                      <b>{fmtMD(r.due)}</b>
                    </div>
                    <span className={`badge ${KIND_BADGE[r.kind] ?? "badge-gray"}`}>{KIND_LABEL[r.kind] ?? r.kind}</span>
                    <div className="rem-main">
                      <Link className="sm strong" href={r.link}>{r.title}</Link>
                      <div className="tiny dim">{r.id}{r.ownerName ? ` · ${r.ownerName}` : ""}</div>
                    </div>
                    <span className="badge badge-outline rem-project" title={r.projectName}>{r.projectName}</span>
                    <form action={ackMap.has(keyOf(r)) ? restoreReminder : ignoreReminder}>
                      <input type="hidden" name="key" value={keyOf(r)} />
                      <button className="btn btn-ghost btn-sm" type="submit" style={{ flex: "none" }}>
                        {ackMap.has(keyOf(r)) ? "恢复" : "忽略"}
                      </button>
                    </form>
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
