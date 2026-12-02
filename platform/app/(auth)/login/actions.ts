"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { safeNext } from "@/lib/nav";

const schema = z.object({
  // 兼容用户名与邮箱：都走同一个字段
  email: z.string().trim().min(3, "请输入用户名或邮箱").max(120),
  password: z.string().min(1),
  next: z.string().optional(),
});

export async function login(formData: FormData) {
  const parsed = schema.safeParse({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    next: String(formData.get("next") ?? ""),
  });
  if (!parsed.success) redirect("/login?error=" + encodeURIComponent("请填写邮箱与密码"));

  const { email, password, next } = parsed.data;
  const identifier = email.toLowerCase();
  const user = await prisma.user.findFirst({
    where: { OR: [{ email: identifier }, { username: identifier }] },
  });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    redirect("/login?error=" + encodeURIComponent("邮箱或密码不正确"));
  }
  if (user.disabledAt) {
    redirect("/login?error=" + encodeURIComponent("账号待开通或已停用，请联系管理员"));
  }

  const session = await createSession(user!.id, { device: "Chrome · 本机", ip: "127.0.0.1" });
  await prisma.$transaction([
    prisma.user.update({ where: { id: user!.id }, data: { updatedAt: new Date() } }),
    prisma.auditLog.create({ data: { actorId: user!.id, action: "login", targetType: "user", targetId: user!.id, detail: `会话 #${session.id}` } }),
  ]);
  redirect(safeNext(next));
}
