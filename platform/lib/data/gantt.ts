import { prisma } from "@/lib/db";

const DAY = 86400000;
const CN_OFFSET = 8 * 3600_000; // 东八区
/** 东八区日历日序号（忽略服务器时区） */
const cnDay = (d: Date) => Math.floor((d.getTime() + CN_OFFSET) / DAY);
export const dayIndex = (start: Date, d: Date) => cnDay(d) - cnDay(start) + 1;

/** 按东八区日历生成月份刻度；与项目起止日取交集，首月不会出现负区间导致标签重叠 */
export function buildMonthScale(start: Date, due: Date, totalDays: number) {
  const startDayNum = cnDay(start);
  const dueDayNum = cnDay(due);
  const sd = new Date(start.getTime() + CN_OFFSET);
  let y = sd.getUTCFullYear();
  let m = sd.getUTCMonth();

  const months: { label: string; left: number; width: number }[] = [];
  for (let guard = 0; guard < 120; guard++) {
    const monthStartNum = Math.floor(Date.UTC(y, m, 1) / DAY);
    if (monthStartNum > dueDayNum) break;
    const nextMonthNum = Math.floor(Date.UTC(y, m + 1, 1) / DAY);
    const left = Math.max(0, monthStartNum - startDayNum);
    const right = Math.min(totalDays, nextMonthNum - startDayNum);
    if (right > left) {
      months.push({ label: `${m + 1}月`, left: (left / totalDays) * 100, width: ((right - left) / totalDays) * 100 });
    }
    m += 1;
    if (m > 11) { m = 0; y += 1; }
  }
  return months;
}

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

  // 月份刻度（按东八区日历）
  const months = buildMonthScale(start, project.dueDate, totalDays);

  const todayIndex = dayIndex(start, new Date());
  const todayLeft = todayIndex >= 1 && todayIndex <= totalDays ? ((todayIndex - 1) / totalDays) * 100 : null;
  return { start, totalDays, rows, reg, months, project, todayLeft };
}
