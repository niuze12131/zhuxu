"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { buildWeeklyReport } from "@/lib/domain/weekly-report";
import { enqueueNotify } from "@/lib/notify/outbox";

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

/**
 * 发送周报：生成快照（sentAt 非空，内容不再随项目数据变化）+ 站内通知项目成员（按偏好进邮件/IM 发件箱）。
 * 与「生成快照」的区别：发送会触达成员，并且快照带 sentAt 标记。
 */
export async function sendWeekly(projectId: number): Promise<{ ok?: boolean; error?: string; recipients?: number }> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  const m = await projectRole(user.id, projectId);
  if (!m) return { error: "无权访问该项目" };
  if (!can(m.role, "weekly.generate", { isAdmin: user.isAdmin })) return { error: "当前角色不能发送周报" };

  const { title, body } = await buildWeeklyReport(projectId);
  const members = await prisma.projectMember.findMany({ where: { projectId }, select: { userId: true } });
  const recipients = members.map((x) => x.userId).filter((id) => id !== user.id);

  const doc = await prisma.$transaction(async (tx) => {
    const created = await tx.document.create({
      data: { projectId, title, category: "weekly", version: "1", body, sentAt: new Date() },
    });
    await tx.auditLog.create({
      data: { actorId: user.id, action: "send_weekly", targetType: "project", targetId: projectId, detail: `${title}（发送给 ${recipients.length} 人）` },
    });
    await tx.activity.create({
      data: { projectId, actorId: user.id, action: "weekly.send", targetType: "project", targetId: projectId, summary: `发送周报：${title}` },
    });
    return created;
  });

  if (recipients.length) {
    await enqueueNotify({
      projectId,
      recipients,
      kind: "weekly",
      title: `周报：${title}`,
      body: body.slice(0, 400),
      link: `/docs/${doc.id}`,
      excludeUserId: user.id,
    });
  }

  revalidatePath("/weekly");
  revalidatePath("/docs");
  revalidatePath("/dashboard");
  return { ok: true, recipients: recipients.length };
}
