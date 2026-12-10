import { prisma } from "@/lib/db";
import { addDays, cnStartOfDay, cnWeekStart } from "@/lib/date";
import { reminderBuckets } from "@/lib/domain/reminders";

const DAY = 86400000;

export async function buildWeekly(projectId: number, now = new Date()) {
  const project = await prisma.project.findUniqueOrThrow({
    where: { id: projectId },
    select: { id: true, name: true, code: true, health: true, startDate: true, dueDate: true, baselineVersion: true },
  });

  // 自然周：本周一 00:00 ~ 下周一 00:00（东八区）；下周 = 下周一 ~ 下周日
  const weekStart = cnWeekStart(now);
  const weekEnd = addDays(weekStart, 7);
  const nextWeekStart = weekEnd;
  const nextWeekEnd = addDays(weekEnd, 7);

  const [total, done, overdue, doneThisWeek, dueThisWeek, dueNextWeekRaw, blocked, risks, vulns, reqbugs, baseline, weekNotes] = await Promise.all([
    prisma.workPackage.count({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" } } }),
    prisma.workPackage.count({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, status: { code: "done" } } }),
    prisma.workPackage.count({ where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, dueDate: { lt: cnStartOfDay(now) }, status: { code: { not: "done" } } } }),
    prisma.workPackage.findMany({
      where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, status: { code: "done" }, completedAt: { gte: weekStart, lt: weekEnd } },
      orderBy: { completedAt: "asc" },
      select: { code: true, subject: true, dueDate: true, completedAt: true, type: { select: { name: true } }, parent: { select: { code: true, subject: true } }, assignee: { select: { user: { select: { name: true } } } } }, take: 200,
    }),
    prisma.workPackage.findMany({
      where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, dueDate: { gte: weekStart, lt: weekEnd }, status: { code: { not: "done" } } },
      orderBy: { dueDate: "asc" }, take: 100,
      select: { code: true, subject: true, dueDate: true, type: { select: { name: true } }, parent: { select: { code: true, subject: true } } },
    }),
    prisma.workPackage.findMany({
      // 全部未完成的工作包（含以后到期、未排期）
      where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, status: { code: { not: "done" } } },
      orderBy: { dueDate: "asc" }, take: 200,
      select: { code: true, subject: true, dueDate: true, type: { select: { name: true } }, parent: { select: { code: true, subject: true } } },
    }),
    prisma.workPackage.findMany({
      where: { projectId, deletedAt: null, code: { startsWith: "WP-" }, status: { code: "blocked" } },
      select: { code: true, subject: true },
    }),
    prisma.riskDetail.findMany({
      where: { wp: { projectId, deletedAt: null }, status: { notIn: ["closed", "mitigated"] } },
      orderBy: { dueDate: "asc" }, take: 20,
      select: { id: true, category: true, level: true, dueDate: true, wp: { select: { subject: true } } },
    }),
    prisma.vulnRecord.count({ where: { projectId, deletedAt: null, status: { notIn: ["closed", "accepted"] } } }),
    prisma.reqBugRecord.count({ where: { projectId, deletedAt: null, status: { notIn: ["released", "rejected", "closed", "wont_fix"] } } }),
    prisma.baselineItem.findMany({
      where: { baseline: { projectId, isCurrent: true } },
      select: { wpId: true, dueDate: true },
    }),
    prisma.comment.findMany({
      where: { wp: { projectId, deletedAt: null }, createdAt: { gte: weekStart, lt: weekEnd } },
      orderBy: { createdAt: "asc" },
      take: 300,
      select: {
        id: true, body: true, createdAt: true, authorId: true,
        wp: { select: { code: true, subject: true, completedAt: true, status: { select: { name: true } }, assignee: { select: { user: { select: { name: true } } } }, parent: { select: { code: true, subject: true } } } },
      },
    }),
  ]);

  const timingOf = (due: Date | null) =>
    !due ? "unscheduled" : due.getTime() < nextWeekStart.getTime() ? "carried" : due.getTime() < nextWeekEnd.getTime() ? "next" : "later";
  const timingRank: Record<string, number> = { carried: 0, next: 1, later: 2, unscheduled: 3 };
  const dueNextWeek = dueNextWeekRaw
    .map((x) => ({ ...x, carried: timingOf(x.dueDate) === "carried", timing: timingOf(x.dueDate) }))
    .sort((a, b) => (timingRank[a.timing] - timingRank[b.timing]) || ((a.dueDate?.getTime() ?? 0) - (b.dueDate?.getTime() ?? 0)) || a.code.localeCompare(b.code));

  const noteAuthorIds = [...new Set(weekNotes.map((n) => n.authorId))];
  const noteAuthors = noteAuthorIds.length
    ? await prisma.user.findMany({ where: { id: { in: noteAuthorIds } }, select: { id: true, name: true } })
    : [];
  const noteName = new Map(noteAuthors.map((u) => [u.id, u.name]));
  const notes = weekNotes.map((n) => ({
    id: n.id,
    wpCode: n.wp?.code ?? "—",
    wpSubject: n.wp?.subject ?? "—",
    parentCode: n.wp?.parent?.code ?? null,
    parentSubject: n.wp?.parent?.subject ?? null,
    authorName: noteName.get(n.authorId) ?? "—",
    owner: n.wp?.assignee?.user.name ?? null,
    completedAt: n.wp?.completedAt ?? null,
    statusName: n.wp?.status.name ?? "—",
    createdAt: n.createdAt,
    body: n.body,
  }));

  const currentWps = await prisma.workPackage.findMany({
    where: { projectId, deletedAt: null, code: { startsWith: "WP-" } },
    select: { id: true, code: true, subject: true, dueDate: true },
  });
  const baselineMap = new Map(baseline.map((b) => [b.wpId, b.dueDate]));
  const deviations = currentWps
    .filter((w) => baselineMap.has(w.id) && w.dueDate)
    .map((w) => ({ code: w.code, subject: w.subject, days: Math.round((w.dueDate!.getTime() - baselineMap.get(w.id)!.getTime()) / DAY) }))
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
    doneThisWeek, dueThisWeek, dueNextWeek, blocked, risks, vulns, reqbugs, deviations, reminders, notes,
    range: { from: weekStart, to: addDays(weekEnd, -1) },
  };
}
