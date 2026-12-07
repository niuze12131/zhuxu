import { prisma } from "@/lib/db";
import { addDays, cnWeekStart } from "@/lib/date";

const CAPACITY = 40; // 每人每周 40h

export type WorkloadRow = {
  userId: number;
  name: string;
  roleName: string;
  jobTitle: string | null;
  weeks: number[]; // 4 周分配小时
  total: number;
  utilization: number; // 本周 ÷ 40
  state: "overload" | "full" | "normal" | "idle";
  projects: { name: string; hours: number }[];
};

/** 按「工作包起止日期」把计划工时均摊到各自然周（跨周按天拆分） */
function spreadHours(start: Date, due: Date, hours: number, weekStarts: Date[]): number[] {
  const out = new Array(weekStarts.length).fill(0) as number[];
  const from = start.getTime();
  const to = Math.max(due.getTime(), from + 86400000); // 同一天至少算 1 天
  const totalDays = Math.max(1, Math.round((to - from) / 86400000) || 1);
  const perDay = hours / totalDays;

  for (let i = 0; i < weekStarts.length; i++) {
    const ws = weekStarts[i].getTime();
    const we = addDays(weekStarts[i], 7).getTime();
    const overlapStart = Math.max(from, ws);
    const overlapEnd = Math.min(to, we);
    if (overlapEnd <= overlapStart) continue;
    const days = Math.max(0, Math.round((overlapEnd - overlapStart) / 86400000) || 0);
    out[i] += perDay * days;
  }
  return out;
}

export async function teamWorkload(projectIds: number[], now = new Date()) {
  const week0 = cnWeekStart(now);
  const weekStarts = [0, 1, 2, 3].map((i) => addDays(week0, i * 7));
  const horizonEnd = addDays(week0, 28);

  const [members, wps, projects] = await Promise.all([
    prisma.projectMember.findMany({
      where: { projectId: { in: projectIds } },
      select: {
        id: true, userId: true, jobTitle: true,
        role: { select: { code: true, name: true } },
        user: { select: { id: true, name: true, globalRole: true } },
        project: { select: { id: true, name: true } },
      },
      orderBy: { userId: "asc" },
    }),
    prisma.workPackage.findMany({
      where: {
        projectId: { in: projectIds },
        deletedAt: null,
        code: { startsWith: "WP-" },
        estimatedHours: { not: null },
        startDate: { lt: horizonEnd },
        dueDate: { gte: week0 },
      },
      select: { projectId: true, assigneeId: true, startDate: true, dueDate: true, estimatedHours: true },
    }),
    prisma.project.findMany({ where: { id: { in: projectIds } }, select: { id: true, name: true } }),
  ]);

  const projectName = new Map(projects.map((p) => [p.id, p.name]));
  const rows = new Map<number, WorkloadRow>();
  const memberIdToUser = new Map<number, number>();

  for (const m of members) {
    memberIdToUser.set(m.id, m.userId);
    if (!rows.has(m.userId)) {
      rows.set(m.userId, {
        userId: m.userId,
        name: m.user.name,
        roleName: m.role.name,
        jobTitle: m.jobTitle,
        weeks: new Array(4).fill(0),
        total: 0,
        utilization: 0,
        state: "idle",
        projects: [],
      });
    }
  }

  const projectHours = new Map<number, number>();

  for (const wp of wps) {
    const userId = wp.assigneeId ? memberIdToUser.get(wp.assigneeId) : null;
    if (!userId) continue;
    const row = rows.get(userId);
    if (!row) continue;

    if (!wp.startDate || !wp.dueDate) continue;
    const spread = spreadHours(wp.startDate, wp.dueDate, wp.estimatedHours ?? 0, weekStarts);
    for (let i = 0; i < 4; i++) row.weeks[i] += spread[i];
    row.total += spread.reduce((a, b) => a + b, 0);

    const pname = projectName.get(wp.projectId) ?? "未知项目";
    const hours = spread.reduce((a, b) => a + b, 0);
    const existing = row.projects.find((p) => p.name === pname);
    if (existing) existing.hours += hours;
    else row.projects.push({ name: pname, hours });

    projectHours.set(wp.projectId, (projectHours.get(wp.projectId) ?? 0) + spread[0]);
  }

  const list = [...rows.values()].map((r) => {
    const week = Math.round(r.weeks[0]);
    const utilization = Math.round((week / CAPACITY) * 100);
    const state: WorkloadRow["state"] = utilization >= 95 ? "overload" : utilization >= 60 ? "full" : utilization > 0 ? "normal" : "idle";
    return {
      ...r,
      weeks: r.weeks.map((h) => Math.round(h)),
      total: Math.round(r.total),
      utilization,
      state,
      projects: r.projects.map((p) => ({ ...p, hours: Math.round(p.hours) })).sort((a, b) => b.hours - a.hours),
    };
  });

  list.sort((a, b) => b.utilization - a.utilization || b.total - a.total);

  const weekLabels = weekStarts.map((d) => {
    const monday = new Date(d.getTime() + 8 * 3600_000);
    return `${monday.getUTCMonth() + 1}/${monday.getUTCDate()}`;
  });

  const byProject = projects
    .map((p) => ({ name: p.name, hours: Math.round(projectHours.get(p.id) ?? 0) }))
    .filter((p) => p.hours > 0)
    .sort((a, b) => b.hours - a.hours);

  const weekTotal = list.reduce((sum, r) => sum + r.weeks[0], 0);
  const overloaded = list.filter((r) => r.state === "overload").length;

  return { rows: list, weekLabels, byProject, weekTotal, overloaded, capacity: CAPACITY };
}
