"use server";

import { revalidatePath } from "next/cache";
import { setFlash } from "@/lib/flash";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { enqueueNotify } from "@/lib/notify/outbox";

async function guard(wpId: number) {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" as const };
  const wp = await prisma.workPackage.findUnique({ where: { id: wpId }, select: { projectId: true, subject: true, code: true, assigneeId: true } });
  if (!wp) return { error: "工作包不存在" as const };
  const m = await projectRole(user.id, wp.projectId);
  if (!m) return { error: "无权访问该项目" as const };
  return { user, wp, role: m.role };
}

export async function addComment(formData: FormData): Promise<void> {
  const wpId = Number(formData.get("wpId"));
  const body = String(formData.get("body") ?? "").trim();
  if (body.length < 1) return;
  const g = await guard(wpId);
  if ("error" in g) return;
  if (!can(g.role, "comment.create", { isAdmin: g.user.isAdmin })) return;

  const watchers = await prisma.watcher.findMany({ where: { wpId }, select: { userId: true } });
  await prisma.comment.create({ data: { wpId, authorId: g.user.id, body } });

  const recipients = [...watchers.map((w) => w.userId), g.wp.assigneeId].filter((x): x is number => !!x && x !== g.user.id);
  if (recipients.length) {
    await enqueueNotify({
      projectId: g.wp.projectId,
      recipients,
      kind: "comment",
      title: `${g.user.name} 评论了 ${g.wp.code}`,
      body: `${g.wp.subject}\n${body.slice(0, 120)}`,
      link: `/work-packages/${wpId}`,
    });
  }
  revalidatePath(`/work-packages/${wpId}`);
}

export async function toggleWatch(wpId: number): Promise<{ watching: boolean }> {
  const g = await guard(wpId);
  if ("error" in g) return { watching: false };
  const existing = await prisma.watcher.findUnique({ where: { wpId_userId: { wpId, userId: g.user.id } } });
  if (existing) {
    await prisma.watcher.delete({ where: { wpId_userId: { wpId, userId: g.user.id } } });
    revalidatePath(`/work-packages/${wpId}`);
    return { watching: false };
  }
  await prisma.watcher.create({ data: { wpId, userId: g.user.id } });
  revalidatePath(`/work-packages/${wpId}`);
  return { watching: true };
}

export async function addRelation(formData: FormData): Promise<void> {
  const wpId = Number(formData.get("wpId"));
  const toId = Number(formData.get("toId"));
  const direction = String(formData.get("direction") ?? "after"); // after: to 依赖 wp；before: wp 依赖 to
  if (!toId || toId === wpId) return;
  const g = await guard(wpId);
  if ("error" in g) return;
  if (!can(g.role, "wp.edit", { isAdmin: g.user.isAdmin })) return;

  const fromId = direction === "after" ? toId : wpId;
  const to = direction === "after" ? wpId : toId;
  const exists = await prisma.wpRelation.findUnique({ where: { fromId_toId: { fromId, toId: to } } });
  if (!exists) await prisma.wpRelation.create({ data: { fromId, toId: to } });
  revalidatePath(`/work-packages/${wpId}`);
}

export async function removeRelation(formData: FormData): Promise<void> {
  const id = Number(formData.get("relationId"));
  const wpId = Number(formData.get("wpId"));
  const g = await guard(wpId);
  if ("error" in g) return;
  if (!can(g.role, "wp.edit", { isAdmin: g.user.isAdmin })) return;
  await prisma.wpRelation.deleteMany({ where: { id, OR: [{ fromId: wpId }, { toId: wpId }] } });
  revalidatePath(`/work-packages/${wpId}`);
}

export async function deleteWorkPackage(formData: FormData): Promise<void> {
  const wpId = Number(formData.get("wpId"));
  const g = await guard(wpId);
  if ("error" in g) return;
  if (!can(g.role, "wp.delete", { isAdmin: g.user.isAdmin })) return;

  await prisma.$transaction([
    prisma.workPackage.update({ where: { id: wpId }, data: { deletedAt: new Date() } }),
    prisma.activity.create({ data: { projectId: g.wp.projectId, actorId: g.user.id, action: "wp.delete", targetType: "work_package", targetId: wpId, summary: `删除工作包：${g.wp.code}` } }),
    prisma.auditLog.create({ data: { actorId: g.user.id, action: "delete_work_package", targetType: "work_package", targetId: wpId, detail: `${g.wp.code} ${g.wp.subject}` } }),
  ]);
  revalidatePath("/work-packages");
  redirect(`/work-packages?deleted=${wpId}`);
}

export async function restoreWorkPackage(formData: FormData): Promise<void> {
  const wpId = Number(formData.get("wpId"));
  const g = await guard(wpId);
  if ("error" in g) return;
  if (!can(g.role, "wp.delete", { isAdmin: g.user.isAdmin })) return;
  await prisma.workPackage.update({ where: { id: wpId }, data: { deletedAt: null } });
  await prisma.auditLog.create({ data: { actorId: g.user.id, action: "restore", targetType: "work_package", targetId: wpId } });
  revalidatePath("/work-packages");
}
