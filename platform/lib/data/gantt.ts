import { prisma } from "@/lib/db";

const DAY = 86400000;
const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const dayIndex = (start: Date, d: Date) => Math.floor((startOfDay(d).getTime() - startOfDay(start).getTime()) / DAY) + 1;

export type GanttRow = {
  id: string;
  code: string;
  title: string;
  start: Date | null;
  due: Date | null;
  progress: number;
  kind: "phase" | "task" | "milestone" | "risk" | "vuln" | "req" | "bug";
  owner?: string;
  baseline?: { start: Date; due: Date };
  href?: string;
};

export async function ganttData(projectId: number) {
  const project = await prisma.project.findUniqueOrThrow({ where: { id: projectId }, select: { startDate: true, dueDate: true } });
  const start = project.startDate;
  const totalDays = Math.max(30, dayIndex(start, project.dueDate));

  const wps = await prisma.workPackage.findMany({
    where: { projectId, deletedAt: null, code: { startsWith: "WP-" } },
    orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
    select: {
      id: true, code: true, subject: true, startDate: true, dueDate: true, progress: true,
      type: { select: { code: true } }, assignee: { select: { user: { select: { name: true } } } },
    },
  });

  const baseline = await prisma.baselineItem.findMany({
    where: { baseline: { projectId, isCurrent: true } },
    select: { wpId: true, startDate: true, dueDate: true },
  });
  const baselineMap = new Map(baseline.map((b) => [b.wpId, b]));

  const rows: GanttRow[] = wps.map((w) => ({
    id: String(w.id),
    code: w.code,
    title: w.subject,
    start: w.startDate,
    due: w.dueDate,
    progress: w.progress,
    kind: w.type.code === "phase" ? "phase" : w.type.code === "milestone" ? "milestone" : "task",
    owner: w.assignee?.user.name,
    baseline: baselineMap.get(w.id) ? { start: baselineMap.get(w.id)!.startDate, due: baselineMap.get(w.id)!.dueDate } : undefined,
    href: `/work-packages/${w.id}`,
  }));

  const [risks, vulns, reqbugs] = await Promise.all([
    prisma.riskDetail.findMany({
      where: { wp: { projectId, deletedAt: null }, dueDate: { not: null } },
      select: { id: true, category: true, raised: true, dueDate: true, wp: { select: { subject: true } } },
    }),
    prisma.vulnRecord.findMany({ where: { projectId, deletedAt: null }, select: { id: true, code: true, title: true, foundAt: true, dueAt: true } }),
    prisma.reqBugRecord.findMany({ where: { projectId, deletedAt: null, expectAt: { not: null } }, select: { id: true, code: true, kind: true, title: true, createdAt: true, expectAt: true } }),
  ]);

  const reg: GanttRow[] = [];
  for (const r of risks) {
    reg.push({ id: `k${r.id}`, code: r.category === "risk" ? `R-${r.id}` : `I-${r.id}`, title: r.wp.subject, start: r.raised, due: r.dueDate!, progress: 0, kind: "risk", href: `/risks/${r.id}` });
  }
  for (const v of vulns) {
    reg.push({ id: `v${v.id}`, code: v.code, title: v.title, start: v.foundAt, due: v.dueAt, progress: 0, kind: "vuln", href: `/vulns/${v.id}` });
  }
  for (const r of reqbugs) {
    reg.push({ id: `r${r.id}`, code: r.code, title: r.title, start: r.createdAt, due: r.expectAt!, progress: 0, kind: r.kind === "requirement" ? "req" : "bug", href: `/reqbug/${r.id}` });
  }

  // 月份刻度
  const months: { label: string; left: number; width: number }[] = [];
  const cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  while (cursor <= project.dueDate) {
    const mStart = new Date(cursor);
    const mEnd = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
    const left = Math.max(0, Math.floor((mStart.getTime() - startOfDay(start).getTime()) / DAY));
    const width = Math.floor((mEnd.getTime() - mStart.getTime()) / DAY);
    months.push({ label: `${mStart.getMonth() + 1}月`, left: (left / totalDays) * 100, width: (width / totalDays) * 100 });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  const todayIndex = dayIndex(start, new Date());
  const todayLeft = todayIndex >= 1 && todayIndex <= totalDays ? ((todayIndex - 1) / totalDays) * 100 : null;
  return { start, totalDays, rows, reg, months, project, todayLeft };
}
