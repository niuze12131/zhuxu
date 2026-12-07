import { prisma } from "@/lib/db";

const DAY = 86400_000;

/** 东八区某天 00:00 的 UTC 时间戳 */
function cnDayStart(d: Date) {
  const cn = new Date(d.getTime() + 8 * 3600_000);
  return Date.UTC(cn.getUTCFullYear(), cn.getUTCMonth(), cn.getUTCDate()) - 8 * 3600_000;
}

function cnWeekStart(now = new Date()) {
  const cn = new Date(now.getTime() + 8 * 3600_000);
  const dow = cn.getUTCDay() === 0 ? 7 : cn.getUTCDay();
  return cnDayStart(now) - (dow - 1) * DAY;
}

/** 近 N 周：每周新增 / 完成的工作包数量 */
export async function completionTrend(projectIds: number[], weeks = 8, now = new Date()) {
  const thisWeek = cnWeekStart(now);
  const from = thisWeek - (weeks - 1) * 7 * DAY;
  const to = thisWeek + 7 * DAY;

  const rows = await prisma.workPackage.findMany({
    where: {
      projectId: { in: projectIds },
      deletedAt: null,
      code: { startsWith: "WP-" },
      OR: [
        { createdAt: { gte: new Date(from), lt: new Date(to) } },
        { completedAt: { gte: new Date(from), lt: new Date(to) } },
      ],
    },
    select: { createdAt: true, completedAt: true, status: { select: { code: true } } },
  });

  const labels: string[] = [];
  const created: number[] = [];
  const done: number[] = [];
  for (let i = 0; i < weeks; i++) {
    const start = from + i * 7 * DAY;
    const end = start + 7 * DAY;
    const cn = new Date(start + 8 * 3600_000);
    labels.push(`${String(cn.getUTCMonth() + 1).padStart(2, "0")}/${String(cn.getUTCDate()).padStart(2, "0")}`);
    created.push(rows.filter((r) => r.createdAt.getTime() >= start && r.createdAt.getTime() < end).length);
    done.push(rows.filter((r) => r.status.code === "done" && r.completedAt && r.completedAt.getTime() >= start && r.completedAt.getTime() < end).length);
  }
  return { labels, created, done, thisWeekCount: done[weeks - 1] ?? 0, createdThisWeek: created[weeks - 1] ?? 0 };
}

export type CalendarDay = {
  date: string;
  day: number;
  inMonth: boolean;
  isToday: boolean;
  due: number;
  meeting: number;
  deliverable: number;
};

/** 月历数据：截止工作包 / 会议 / 交付物 */
export async function monthCalendar(projectIds: number[], month: string) {
  const [y, m] = month.split("-").map(Number);
  const monthStart = new Date(Date.UTC(y, m - 1, 1) - 8 * 3600_000);
  const nextMonth = new Date(Date.UTC(m === 12 ? y + 1 : y, m === 12 ? 0 : m, 1) - 8 * 3600_000);
  const gridStart = monthStart.getTime() - ((new Date(monthStart.getTime() + 8 * 3600_000).getUTCDay() + 6) % 7) * DAY;

  const [wps, meetings, deliverables] = await Promise.all([
    prisma.workPackage.findMany({
      where: { projectId: { in: projectIds }, deletedAt: null, code: { startsWith: "WP-" }, dueDate: { gte: monthStart, lt: nextMonth } },
      select: { dueDate: true },
    }),
    prisma.meeting.findMany({ where: { projectId: { in: projectIds }, startAt: { gte: monthStart, lt: nextMonth } }, select: { startAt: true } }),
    prisma.deliverable.findMany({ where: { projectId: { in: projectIds }, deletedAt: null, plannedDate: { gte: monthStart, lt: nextMonth } }, select: { plannedDate: true } }),
  ]);

  const key = (d: Date) => {
    const cn = new Date(d.getTime() + 8 * 3600_000);
    return `${cn.getUTCFullYear()}-${String(cn.getUTCMonth() + 1).padStart(2, "0")}-${String(cn.getUTCDate()).padStart(2, "0")}`;
  };
  const dueMap = new Map<string, number>();
  const meetMap = new Map<string, number>();
  const delMap = new Map<string, number>();
  for (const w of wps) if (w.dueDate) dueMap.set(key(w.dueDate), (dueMap.get(key(w.dueDate)) ?? 0) + 1);
  for (const mt of meetings) meetMap.set(key(mt.startAt), (meetMap.get(key(mt.startAt)) ?? 0) + 1);
  for (const d of deliverables) delMap.set(key(d.plannedDate), (delMap.get(key(d.plannedDate)) ?? 0) + 1);

  const todayKey = key(new Date());
  const days: CalendarDay[] = [];
  for (let i = 0; i < 42; i++) {
    const ts = gridStart + i * DAY;
    const d = new Date(ts);
    const k = key(d);
    const cn = new Date(ts + 8 * 3600_000);
    days.push({
      date: k,
      day: cn.getUTCDate(),
      inMonth: cn.getUTCMonth() === m - 1,
      isToday: k === todayKey,
      due: dueMap.get(k) ?? 0,
      meeting: meetMap.get(k) ?? 0,
      deliverable: delMap.get(k) ?? 0,
    });
  }

  return {
    month,
    label: `${y} 年 ${m} 月`,
    days,
    daysInMonth: new Date(Date.UTC(y, m, 0)).getUTCDate(),
    prev: `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, "0")}`,
    next: `${m === 12 ? y + 1 : y}-${String(m === 12 ? 1 : m + 1).padStart(2, "0")}`,
  };
}
