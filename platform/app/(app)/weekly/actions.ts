"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { buildWeeklyReport } from "@/lib/domain/weekly-report";

export async function generateWeekly(projectId: number): Promise<{ ok?: boolean; error?: string }> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  const m = await projectRole(user.id, projectId);
  if (!m) return { error: "无权访问该项目" };
  if (!can(m.role, "weekly.generate", { isAdmin: user.isAdmin })) return { error: "当前角色不能生成周报" };

  const { title, body } = await buildWeeklyReport(projectId);

  await prisma.$transaction([
    prisma.document.create({ data: { projectId, title, category: "weekly", version: "1", body } }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "generate_weekly", targetType: "project", targetId: projectId, detail: title } }),
    prisma.activity.create({ data: { projectId, actorId: user.id, action: "weekly.generate", targetType: "project", targetId: projectId, summary: `生成周报：${title}` } }),
  ]);
  revalidatePath("/weekly");
  revalidatePath("/docs");
  return { ok: true };
}
