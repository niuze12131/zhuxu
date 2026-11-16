"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { safeNext } from "@/lib/nav";

const schema = z.object({
  email: z.string().email(),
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
  const user = await prisma.user.findUnique({ where: { email } });
  const ok = user && !user.disabledAt && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) redirect("/login?error=" + encodeURIComponent("邮箱或密码不正确"));

  const session = await createSession(user!.id, { device: "Chrome · 本机", ip: "127.0.0.1" });
  await prisma.$transaction([
    prisma.user.update({ where: { id: user!.id }, data: { updatedAt: new Date() } }),
    prisma.auditLog.create({ data: { actorId: user!.id, action: "login", targetType: "user", targetId: user!.id, detail: `会话 #${session.id}` } }),
  ]);
  redirect(safeNext(next));
}
