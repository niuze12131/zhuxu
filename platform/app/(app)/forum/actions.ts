"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";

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
  revalidatePath("/forum");
  redirect(`/forum/${t.id}`);
}

export async function reply(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const threadId = Number(formData.get("threadId"));
  const body = String(formData.get("body") ?? "").trim();
  if (body.length < 2) return;
  const t = await prisma.forumThread.findUnique({ where: { id: threadId }, select: { projectId: true } });
  if (!t) return;
  const m = await projectRole(user.id, t.projectId);
  if (!m || !can(m.role, "forum.post", { isAdmin: user.isAdmin })) return;
  await prisma.forumPost.create({ data: { threadId, authorId: user.id, body } });
  await prisma.forumThread.update({ where: { id: threadId }, data: { updatedAt: new Date() } });
  revalidatePath(`/forum/${threadId}`);
}
