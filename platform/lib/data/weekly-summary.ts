import { buildWeekly } from "@/lib/domain/weekly";

export type WeeklySummary = {
  id: number;
  code: string;
  name: string;
  health: string;
  total: number;
  done: number;
  percent: number;
  overdue: number;
  doneThisWeek: { code: string; subject: string; type: string; parentCode: string | null; completedAt: Date | null; dueDate: Date | null; owner: string | null }[];
  dueNextWeek: number;
  dueNextWeekItems: { code: string; subject: string; dueDate: Date | null; type: string; parentCode: string | null; carried: boolean; timing: string }[];
  risks: number;
  blocked: number;
  notes: { authorName: string; wpCode: string; wpSubject: string; parentCode: string | null; body: string; createdAt: Date; owner: string | null; completedAt: Date | null; statusName: string }[];
  notificationWaiting: number;
};

/** 跨项目周报汇总：逐个项目复用 buildWeekly 的统计口径 */
export async function weeklySummary(projectIds: number[]): Promise<WeeklySummary[]> {
  const rows = await Promise.all(
    projectIds.map(async (id) => {
      const w = await buildWeekly(id);
      return {
        id: w.project.id,
        code: w.project.code,
        name: w.project.name,
        health: w.project.health,
        total: w.total,
        done: w.done,
        percent: w.percent,
        overdue: w.overdue,
        doneThisWeek: w.doneThisWeek.map((x) => ({ code: x.code, subject: x.subject, type: x.type.name, parentCode: x.parent?.code ?? null, completedAt: x.completedAt, dueDate: x.dueDate, owner: x.assignee?.user.name ?? null })),
        dueNextWeek: w.dueNextWeek.length,
        dueNextWeekItems: w.dueNextWeek.map((x) => ({ code: x.code, subject: x.subject, dueDate: x.dueDate, type: x.type.name, parentCode: x.parent?.code ?? null, carried: x.carried, timing: x.timing })),
        risks: w.risks.length,
        blocked: w.blocked.length,
        notes: w.notes.map((n) => ({ authorName: n.authorName, wpCode: n.wpCode, wpSubject: n.wpSubject, parentCode: n.parentCode, body: n.body, createdAt: n.createdAt, owner: n.owner, completedAt: n.completedAt, statusName: n.statusName })),
        notificationWaiting: w.reminders.week + w.reminders.today,
      };
    }),
  );

  const healthRank = (h: string) => (h === "critical" ? 0 : h === "at_risk" ? 1 : 2);
  return rows.sort((a, b) => {
    // 有工作包的项目优先，其次按健康度、完成率
    if ((a.total > 0) !== (b.total > 0)) return a.total > 0 ? -1 : 1;
    return healthRank(a.health) - healthRank(b.health) || a.percent - b.percent || a.name.localeCompare(b.name, "zh-CN");
  });
}
