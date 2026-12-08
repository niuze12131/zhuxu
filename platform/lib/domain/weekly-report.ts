import { buildWeekly } from "@/lib/domain/weekly";
import { fmtMD } from "@/lib/format";

export type WeeklyReportPayload = { title: string; body: string };

/** 统一生成周报标题与正文（手动生成 / 定时任务共用） */
export async function buildWeeklyReport(projectId: number): Promise<WeeklyReportPayload> {
  const w = await buildWeekly(projectId);
  const title = `项目周报 ${fmtMD(w.range.from)} — ${fmtMD(w.range.to)}`;
  const body = [
    `项目：${w.project.name}（${w.project.code}）`,
    `完成率：${w.percent}%（${w.done}/${w.total}），逾期 ${w.overdue} 条`,
    `本周完成：${w.doneThisWeek.map((x) => `${x.parent ? `${x.parent.code} › ` : ""}${x.code} ${x.subject}`).join("；") || "无"}`,
    `下周计划：${w.dueNextWeek.map((x) => `${x.parent ? `${x.parent.code} › ` : ""}${x.code} ${x.subject}（${fmtMD(x.dueDate)}）`).join("；") || "无"}`,
    `风险：${w.risks.map((r) => r.wp.subject).join("；") || "无"}`,
    `需支持：${w.blocked.map((x) => `${x.code} ${x.subject}`).join("；") || "无"}`,
    `偏差：${w.deviations.map((d) => `${d.code} ${d.days > 0 ? "+" : ""}${d.days} 天`).join("；") || "无"}`,
    `本周进展备注（${w.notes.length} 条）：${w.notes.map((n) => `${n.parentCode ? `${n.parentCode} › ` : ""}${n.wpCode}｜${n.authorName}：${n.body.replace(/!\[[^\]]*\]\([^)]*\)/g, "[图片]").replace(/\s+/g, " ").slice(0, 160)}`).join("；") || "无"}`,
  ].join("\n");
  return { title, body };
}

/** 判断当前时间是否命中自动生成配置（东八区） */
export function shouldRunWeekly(
  now: Date,
  cfg: { enabled: boolean; weekday: number; time: string },
): boolean {
  if (!cfg.enabled) return false;
  const cn = new Date(now.getTime() + 8 * 3600_000);
  // JS: 0=周日；配置 1-7（1=周一），换算成 JS 的 1-7
  const jsDay = cn.getUTCDay() === 0 ? 7 : cn.getUTCDay();
  if (jsDay !== cfg.weekday) return false;
  const hhmm = `${String(cn.getUTCHours()).padStart(2, "0")}:${String(cn.getUTCMinutes()).padStart(2, "0")}`;
  return hhmm === cfg.time;
}
