/**
 * 到期提醒聚合（09 · 不落表，读时计算）
 * 九类来源：里程碑 / 工作包截止 / 质保到期 / 风险与问题 / 漏洞整改 / 需求期望上线 / 缺陷期望修复 / 合同服务期 / 会议
 */
import { prisma } from "@/lib/db";
import { cnStartOfDay } from "@/lib/date";

export type ReminderKind =
  | "milestone" | "workpackage" | "warranty" | "risk" | "vuln" | "requirement" | "bug" | "contract" | "meeting";

export type Reminder = {
  kind: ReminderKind;
  id: string;
  projectId: number;
  title: string;
  due: Date;
  level?: "severe" | "high" | "mid" | "low";
  link: string;
  projectName: string;
  ownerName?: string;
};

export type BucketKey = "overdue" | "today" | "week" | "month" | "quarter" | "later";

export const BUCKET_LABEL: Record<BucketKey, string> = {
  overdue: "已逾期",
  today: "今天",
  week: "7 天内",
  month: "30 天内",
  quarter: "90 天内",
  later: "更晚",
};

const DAY = 86400000;

/**
 * 东八区「今天 00:00」（返回对应 UTC 瞬时）。
 * 注意：不要用 setHours(0,0,0,0) —— 它按进程时区算，容器通常是 UTC，
 * 会与 dueDate 的 +08:00 零点错位一天（曾导致「今天到期」被判为已逾期）。
 */
export function startOfToday(now = new Date()) {
  return cnStartOfDay(now);
}

/** 东八区第几天（整数），用于跨日比较 */
export function cnDayIndex(d: Date) {
  return Math.floor(cnStartOfDay(d).getTime() / DAY);
}

export function bucketOf(due: Date, now = new Date()): BucketKey {
  const diff = cnDayIndex(due) - cnDayIndex(now);
  if (diff < 0) return "overdue";
  if (diff === 0) return "today";
  if (diff <= 7) return "week";
  if (diff <= 30) return "month";
  if (diff <= 90) return "quarter";
  return "later";
}

export const BUCKET_ORDER: BucketKey[] = ["overdue", "today", "week", "month", "quarter", "later"];

/** 提醒的处理状态：忽略 = 永久隐藏；稍后 = 到期前隐藏 */
export type ReminderAckState = { ackedAt?: Date | null; snoozeUntil?: Date | null };

/** 该提醒此刻是否应被隐藏（未勾选「显示已忽略」时用） */
export function isReminderHidden(ack: ReminderAckState | null | undefined, now = new Date()): boolean {
  if (!ack) return false;
  if (ack.ackedAt) return true;
  if (ack.snoozeUntil && ack.snoozeUntil.getTime() > now.getTime()) return true;
  return false;
}

/** 稍后提醒的到期时间（东八区自然日，按天顺延） */
export function snoozeUntilFrom(days: number, now = new Date()): Date {
  return new Date(cnStartOfDay(now).getTime() + Math.max(1, Math.trunc(days)) * DAY);
}

export async function collectReminders(projectId: number, now = new Date()): Promise<Reminder[]> {
  const horizon = new Date(startOfToday(now).getTime() + 400 * DAY);
  const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId }, select: { name: true, warrantyEnd: true, serviceEndDate: true } });

  const [wps, risks, vulns, reqbugs, deliverables, meetings] = await Promise.all([
    prisma.workPackage.findMany({
      where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, dueDate: { lte: horizon }, status: { code: { not: "done" } } },
      select: { id: true, code: true, subject: true, dueDate: true, type: { select: { code: true } }, assignee: { select: { user: { select: { name: true } } } } },
    }),
    prisma.riskDetail.findMany({
      where: { wp: { projectId, deletedAt: null }, dueDate: { lte: horizon, not: null }, status: { notIn: ["closed", "mitigated"] } },
      select: { id: true, category: true, level: true, dueDate: true, wp: { select: { code: true, subject: true } } },
    }),
    prisma.vulnRecord.findMany({
      where: { projectId, deletedAt: null, dueAt: { lte: horizon }, status: { notIn: ["closed", "accepted"] } },
      select: { id: true, code: true, title: true, level: true, dueAt: true, ownerId: true },
    }),
    prisma.reqBugRecord.findMany({
      where: { projectId, deletedAt: null, expectAt: { lte: horizon, not: null }, status: { notIn: ["released", "rejected", "closed", "wont_fix"] } },
      select: { id: true, code: true, kind: true, title: true, severity: true, priority: true, expectAt: true },
    }),
    prisma.deliverable.findMany({
      where: { projectId, deletedAt: null, plannedDate: { lte: horizon }, status: { in: ["pending", "submitted", "rejected"] } },
      select: { id: true, title: true, plannedDate: true },
    }),
    prisma.meeting.findMany({ where: { projectId, startAt: { gte: startOfToday(now) } }, select: { id: true, title: true, startAt: true } }),
  ]);

  const out: Reminder[] = [];
  for (const w of wps) {
    if (!w.dueDate) continue;
    out.push({
      kind: w.type.code === "milestone" ? "milestone" : "workpackage",
      id: w.code, projectId, title: w.subject, due: w.dueDate,
      link: `/work-packages/${w.id}`, projectName: project.name,
      ownerName: w.assignee?.user.name,
    });
  }
  for (const r of risks) {
    out.push({
      kind: "risk", id: `${r.category === "risk" ? "R" : "I"}-${r.id}`, projectId, title: r.wp.subject,
      due: r.dueDate!, level: r.level as Reminder["level"], link: `/risks/${r.id}`, projectName: project.name,
    });
  }
  for (const v of vulns) {
    out.push({ kind: "vuln", id: v.code, projectId, title: v.title, due: v.dueAt, level: v.level as Reminder["level"], link: `/vulns/${v.id}`, projectName: project.name });
  }
  for (const r of reqbugs) {
    out.push({
      kind: r.kind === "requirement" ? "requirement" : "bug", id: r.code, projectId, title: r.title,
      due: r.expectAt!, level: (r.severity ?? r.priority ?? undefined) as Reminder["level"],
      link: `/reqbug/${r.id}`, projectName: project.name,
    });
  }
  for (const d of deliverables) {
    out.push({ kind: "workpackage", id: `DEL-${d.id}`, projectId, title: `交付物：${d.title}`, due: d.plannedDate, link: `/deliverables`, projectName: project.name });
  }
  for (const m of meetings) {
    out.push({ kind: "meeting", id: `MT-${m.id}`, projectId, title: m.title, due: m.startAt, link: `/meetings`, projectName: project.name });
  }
  if (project.warrantyEnd) {
    out.push({ kind: "warranty", id: "warranty", projectId, title: `${project.name} 质保到期`, due: project.warrantyEnd, link: "/warranty", projectName: project.name, level: "severe" });
  }
  if (project.serviceEndDate) {
    out.push({ kind: "contract", id: "service", projectId, title: `${project.name} 服务期到期`, due: project.serviceEndDate, link: "/warranty", projectName: project.name, level: "mid" });
  }

  return out.sort((a, b) => a.due.getTime() - b.due.getTime());
}

export async function reminderBuckets(projectId: number, now = new Date()) {
  const all = await collectReminders(projectId, now);
  const buckets = new Map<BucketKey, Reminder[]>();
  for (const k of BUCKET_ORDER) buckets.set(k, []);
  for (const r of all) buckets.get(bucketOf(r.due, now))!.push(r);
  return { all, buckets };
}


/** 跨项目聚合（用于「全部项目」组的到期提醒） */
export async function collectRemindersForProjects(projectIds: number[], now = new Date()): Promise<Reminder[]> {
  const lists = await Promise.all(projectIds.map((id) => collectReminders(id, now).catch(() => [] as Reminder[])));
  return lists.flat().sort((a, b) => a.due.getTime() - b.due.getTime());
}

export async function reminderBucketsForProjects(projectIds: number[], now = new Date()) {
  const all = await collectRemindersForProjects(projectIds, now);
  const buckets = new Map<BucketKey, Reminder[]>();
  for (const k of BUCKET_ORDER) buckets.set(k, []);
  for (const r of all) buckets.get(bucketOf(r.due, now))!.push(r);
  return { all, buckets };
}
