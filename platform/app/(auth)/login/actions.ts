"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { safeNext } from "@/lib/nav";
import { checkLoginBlocked, clearLoginFailures, recordLoginFailure } from "@/lib/domain/rate-limit";
import { forgetLook, normalizeLook, rememberLook, DEFAULT_LOOK } from "@/lib/theme";

/** 取请求来源 IP（反代下取 X-Forwarded-For 第一段） */
async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "local").split(",")[0]!.trim();
}

const MINUTE = 60_000;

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
  const attempt = { accountKey: identifier, ipKey: await clientIp() };

  // 先看是否已被锁，避免持续跑 bcrypt 与账号探测
  const blockedMs = checkLoginBlocked(attempt);
  if (blockedMs !== null) {
    redirect("/login?error=" + encodeURIComponent(`尝试次数过多，请 ${Math.ceil(blockedMs / MINUTE)} 分钟后再试`));
  }

  const user = await prisma.user.findFirst({
    where: { OR: [{ email: identifier }, { username: identifier }] },
  });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    recordLoginFailure(attempt);
    redirect("/login?error=" + encodeURIComponent("邮箱或密码不正确"));
  }
  if (user.disabledAt) {
    redirect("/login?error=" + encodeURIComponent("账号待开通或已停用，请联系管理员"));
  }

  clearLoginFailures(attempt);

  // 记住该账号的外观：登出后登录页仍沿用；未自定义时清掉 Cookie，回到组织默认
  const pref = await prisma.userPreference.findUnique({
    where: { userId: user!.id },
    select: { skin: true, pxtheme: true, skinCustomized: true },
  });
  if (pref?.skinCustomized) await rememberLook(normalizeLook(pref.skin, pref.pxtheme, DEFAULT_LOOK));
  else await forgetLook();

  const session = await createSession(user!.id, { device: "Chrome · 本机", ip: attempt.ipKey });
  await prisma.$transaction([
    prisma.user.update({ where: { id: user!.id }, data: { updatedAt: new Date() } }),
    prisma.auditLog.create({ data: { actorId: user!.id, action: "login", targetType: "user", targetId: user!.id, detail: `会话 #${session.id}` } }),
  ]);
  redirect(safeNext(next));
}
