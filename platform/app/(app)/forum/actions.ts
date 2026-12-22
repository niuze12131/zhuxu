"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { setFlash } from "@/lib/flash";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";
import { notifyForumNewThread, notifyForumReply } from "@/lib/notify/forum";

export type ThreadState = { error?: string };

export async function createThread(_prev: ThreadState, formData: FormData): Promise<ThreadState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  const projectId = Number(formData.get("projectId"));
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  const category = String(formData.get("category") ?? "");
  if (title.length < 3) return { error: "标题至少 3 个字" };
  if (body.length < 5) return { error: "正文至少 5 个字" };

  const m = await projectRole(user.id, projectId);
  if (!m) return { error: "无权访问该项目" };
  if (!can(m.role, "forum.post", { isAdmin: user.isAdmin })) return { error: "只读观察者不能发帖" };

  const cat = await prisma.forumCategory.findUnique({ where: { code: category } });
  if (!cat) return { error: "分类不存在" };

  const t = await prisma.forumThread.create({ data: { projectId, categoryId: cat.id, title, body, authorId: user.id } });
  await notifyForumNewThread({
    projectId, threadId: t.id, threadTitle: title,
    actorId: user.id, actorName: user.name, body,
  });
  revalidatePath("/forum");
  redirect(`/forum/${t.id}`);
}

export async function reply(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const threadId = Number(formData.get("threadId"));
  const body = String(formData.get("body") ?? "").trim();
  if (body.length < 2) return;
  const t = await prisma.forumThread.findUnique({ where: { id: threadId }, select: { projectId: true, title: true, authorId: true } });
  if (!t) return;
  const m = await projectRole(user.id, t.projectId);
  if (!m || !can(m.role, "forum.post", { isAdmin: user.isAdmin })) return;
  await prisma.$transaction([
    prisma.forumPost.create({ data: { threadId, authorId: user.id, body } }),
    prisma.forumThread.update({ where: { id: threadId }, data: { updatedAt: new Date() } }),
  ]);
  await notifyForumReply({
    projectId: t.projectId, threadId, threadTitle: t.title, threadAuthorId: t.authorId,
    actorId: user.id, actorName: user.name, body,
  });
  revalidatePath(`/forum/${threadId}`);
}

/* ---------------- 帖子管理 ---------------- */


export type ThreadEditState = { ok?: boolean; error?: string };

async function threadGuard(threadId: number) {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" as const };
  const t = await prisma.forumThread.findUnique({ where: { id: threadId }, select: { projectId: true, title: true, authorId: true } });
  if (!t) return { error: "帖子不存在" as const };
  const m = await projectRole(user.id, t.projectId);
  if (!m) return { error: "无权访问该项目" as const };
  const manager = can(m.role, "forum.manage", { isAdmin: user.isAdmin });
  if (!manager && t.authorId !== user.id) return { error: "只有作者或项目经理可以操作" as const };
  return { user, t, manager };
}

export async function updateThread(_prev: ThreadEditState, formData: FormData): Promise<ThreadEditState> {
  const id = Number(formData.get("id"));
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();
  if (title.length < 2) return { error: "标题至少 2 个字" };
  if (body.length < 5) return { error: "内容至少 5 个字" };

  const g = await threadGuard(id);
  if ("error" in g) return { error: g.error ?? "操作未生效" };

  await prisma.forumThread.update({ where: { id }, data: { title, body } });
  await setFlash("ok", "帖子已更新");
  revalidatePath(`/forum/${id}`);
  revalidatePath("/forum");
  return { ok: true };
}

export async function toggleThread(formData: FormData): Promise<void> {
  const id = Number(formData.get("id"));
  const field = String(formData.get("field"));
  if (field !== "pinned" && field !== "closed") { await setFlash("error", "参数不正确"); return; }

  const user = await getSessionUser();
  if (!user) { await setFlash("error", "登录已过期"); return; }
  const t = await prisma.forumThread.findUnique({ where: { id }, select: { projectId: true, pinned: true, closed: true } });
  if (!t) { await setFlash("error", "帖子不存在"); return; }
  const m = await projectRole(user.id, t.projectId);
  if (!m || !can(m.role, "forum.manage", { isAdmin: user.isAdmin })) { await setFlash("error", "当前角色不能管理帖子"); return; }

  const next = field === "pinned" ? !t.pinned : !t.closed;
  await prisma.forumThread.update({ where: { id }, data: { [field]: next } });
  await setFlash("ok", field === "pinned" ? (next ? "已置顶" : "已取消置顶") : next ? "已关闭" : "已重新打开");
  revalidatePath(`/forum/${id}`);
  revalidatePath("/forum");
}

export async function deleteThread(formData: FormData): Promise<void> {
  const id = Number(formData.get("id"));
  const g = await threadGuard(id);
  if ("error" in g) { await setFlash("error", g.error ?? "操作未生效"); return; }

  await prisma.$transaction([
    prisma.auditLog.create({ data: { actorId: g.user.id, action: "delete_thread", targetType: "forum_thread", targetId: id, detail: g.t.title } }),
    prisma.forumThread.delete({ where: { id } }),
  ]);
  await setFlash("ok", "帖子已删除");
  revalidatePath("/forum");
  redirect("/forum");
}

export async function deleteReply(formData: FormData): Promise<void> {
  const id = Number(formData.get("postId"));
  const post = await prisma.forumPost.findUnique({ where: { id }, select: { threadId: true, authorId: true, thread: { select: { projectId: true } } } });
  if (!post) return;
  const user = await getSessionUser();
  if (!user) return;
  const m = await projectRole(user.id, post.thread.projectId);
  const manager = m ? can(m.role, "forum.manage", { isAdmin: user.isAdmin }) : false;
  if (!manager && post.authorId !== user.id) { await setFlash("error", "只有作者或项目经理可以删除回复"); return; }

  await prisma.forumPost.delete({ where: { id } });
  await setFlash("ok", "回复已删除");
  revalidatePath(`/forum/${post.threadId}`);
}
