"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { buildWeekly } from "@/lib/domain/weekly";
import { fmtMD } from "@/lib/format";

export async function generateWeekly(projectId: number): Promise<{ ok?: boolean; error?: string }> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  const m = await projectRole(user.id, projectId);
  if (!m) return { error: "无权访问该项目" };
  if (!can(m.role, "weekly.generate", { isAdmin: user.isAdmin })) return { error: "当前角色不能生成周报" };

  const w = await buildWeekly(projectId);
  const title = `项目周报 ${fmtMD(w.range.from)} — ${fmtMD(w.range.to)}`;
  const body = [
    `项目：${w.project.name}（${w.project.code}）`,
    `完成率：${w.percent}%（${w.done}/${w.total}），逾期 ${w.overdue} 条`,
    `本周完成：${w.doneThisWeek.map((x) => `${x.code} ${x.subject}`).join("；") || "无"}`,
    `下周计划：${w.dueNextWeek.map((x) => `${x.code} ${x.subject}（${fmtMD(x.dueDate)}）`).join("；") || "无"}`,
    `风险：${w.risks.map((r) => r.wp.subject).join("；") || "无"}`,
    `需支持：${w.blocked.map((x) => `${x.code} ${x.subject}`).join("；") || "无"}`,
    `偏差：${w.deviations.map((d) => `${d.code} ${d.days > 0 ? "+" : ""}${d.days} 天`).join("；") || "无"}`,
  ].join("\n");

  await prisma.$transaction([
    prisma.document.create({ data: { projectId, title, category: "weekly", version: "1", } }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "generate_weekly", targetType: "project", targetId: projectId, detail: title } }),
    prisma.activity.create({ data: { projectId, actorId: user.id, action: "weekly.generate", targetType: "project", targetId: projectId, summary: `生成周报：${title}` } }),
  ]);
  void body;
  revalidatePath("/weekly");
  revalidatePath("/docs");
  return { ok: true };
}
