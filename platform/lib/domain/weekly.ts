import { prisma } from "@/lib/db";
import { reminderBuckets } from "@/lib/domain/reminders";

const DAY = 86400000;
const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };

export async function buildWeekly(projectId: number, now = new Date()) {
  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    select: { id: true, name: true, code: true, health: true, startDate: true, dueDate: true, baselineVersion: true },
  });

  const weekStart = new Date(startOfDay(now).getTime() - 6 * DAY);
  const nextWeek = new Date(startOfDay(now).getTime() + 7 * DAY);

  const [total, done, overdue, doneThisWeek, dueNextWeek, blocked, risks, vulns, reqbugs, baseline] = await Promise.all([
    prisma.workPackage.count({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" } } }),
    prisma.workPackage.count({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, status: { code: "done" } } }),
    prisma.workPackage.count({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, dueDate: { lt: now }, status: { code: { not: "done" } } } }),
    prisma.workPackage.findMany({
      where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, status: { code: "done" }, completedAt: { gte: weekStart } },
      select: { code: true, subject: true }, take: 10,
    }),
    prisma.workPackage.findMany({
      where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, dueDate: { gte: now, lte: nextWeek }, status: { code: { not: "done" } } },
      orderBy: { dueDate: "asc" }, take: 10,
      select: { code: true, subject: true, dueDate: true },
    }),
    prisma.workPackage.findMany({
      where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, status: { code: "blocked" } },
      select: { code: true, subject: true },
    }),
    prisma.riskDetail.findMany({
      where: { wp: { projectId, deletedAt: null }, status: { notIn: ["closed", "mitigated"] } },
      orderBy: { dueDate: "asc" }, take: 5,
      select: { id: true, category: true, level: true, dueDate: true, wp: { select: { subject: true } } },
    }),
    prisma.vulnRecord.count({ where: { projectId, deletedAt: null, status: { notIn: ["closed", "accepted"] } } }),
    prisma.reqBugRecord.count({ where: { projectId, deletedAt: null, status: { notIn: ["released", "rejected", "closed", "wont_fix"] } } }),
    prisma.baselineItem.findMany({
      where: { baseline: { projectId, isCurrent: true } },
      select: { wpId: true, dueDate: true },
    }),
  ]);

  const currentWps = await prisma.workPackage.findMany({
    where: { projectId, deletedAt: null, code: { startsWith: "WP-" } },
    select: { id: true, code: true, subject: true, dueDate: true },
  });
  const baselineMap = new Map(baseline.map((b) => [b.wpId, b.dueDate]));
  const deviations = currentWps
    .filter((w) => baselineMap.has(w.id))
    .map((w) => ({ code: w.code, subject: w.subject, days: Math.round((w.dueDate.getTime() - baselineMap.get(w.id)!.getTime()) / DAY) }))
    .filter((d) => d.days !== 0)
    .sort((a, b) => b.days - a.days)
    .slice(0, 5);

  const { buckets } = await reminderBuckets(projectId, now);
  const reminders = {
    overdue: buckets.get("overdue")?.length ?? 0,
    today: buckets.get("today")?.length ?? 0,
    week: buckets.get("week")?.length ?? 0,
  };

  return {
    project, total, done, percent: total ? Math.round((done / total) * 100) : 0, overdue,
    doneThisWeek, dueNextWeek, blocked, risks, vulns, reqbugs, deviations, reminders,
    range: { from: weekStart, to: now },
  };
}
