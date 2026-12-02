"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser, SESSION_COOKIE } from "@/lib/auth";
import { cookies } from "next/headers";

export type FormState = { ok?: boolean; error?: string; message?: string };

const pwdSchema = z.object({
  current: z.string().min(1, "请输入当前密码"),
  next: z.string().min(10, "新密码至少 10 位").max(64),
  confirm: z.string().min(1, "请再次输入新密码"),
}).refine((v) => v.next === v.confirm, { message: "两次输入的新密码不一致", path: ["confirm"] })
  .refine((v) => /[A-Za-z]/.test(v.next) && /\d/.test(v.next), { message: "新密码需同时包含字母与数字", path: ["next"] });

export async function changePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await getSessionUser();
  if (!user) return { error: "登录已过期" };
  const parsed = pwdSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };

  const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (!dbUser || !(await bcrypt.compare(parsed.data.current, dbUser.passwordHash))) return { error: "当前密码不正确" };

  const hash = await bcrypt.hash(parsed.data.next, 10);
  const jar = await cookies();
  const sid = Number(jar.get(SESSION_COOKIE)?.value);

  await prisma.$transaction([
    prisma.user.update({ where: { id: user.id }, data: { passwordHash: hash } }),
    prisma.userSession.updateMany({ where: { userId: user.id, id: { not: sid } }, data: { revokedAt: new Date() } }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "change_password", targetType: "user", targetId: user.id, detail: "改密并踢出其他设备" } }),
  ]);
  revalidatePath("/account");
  return { ok: true, message: "密码已更新，其他设备已退出登录" };
}

export async function revokeSession(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const id = Number(formData.get("sessionId"));
  const jar = await cookies();
  const sid = Number(jar.get(SESSION_COOKIE)?.value);
  if (id === sid) return;
  await prisma.userSession.updateMany({ where: { id, userId: user.id }, data: { revokedAt: new Date() } });
  revalidatePath("/account");
}

export async function saveSkin(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const skin = String(formData.get("skin") ?? "pixel");
  const pxtheme = String(formData.get("pxtheme") ?? "");
  const allowed = ["default", "neon", "candy", "pop", "hud", "pixel"];
  if (!allowed.includes(skin)) return;
  const theme = skin === "pixel" ? (pxtheme || "paper") : "";
  await prisma.userPreference.upsert({
    where: { userId: user.id },
    update: { skin, pxtheme: theme, skinCustomized: true },
    create: { userId: user.id, skin, pxtheme: theme, skinCustomized: true, notify: {} },
  });
  revalidatePath("/", "layout");
}

export async function saveNotify(formData: FormData): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const keys = ["assign", "due", "comment", "status", "weekly"];
  const notify: Record<string, boolean> = {};
  for (const k of keys) {
    notify[`${k}.site`] = true;
    notify[`${k}.email`] = formData.get(`email.${k}`) === "on";
    notify[`${k}.im`] = formData.get(`im.${k}`) === "on";
  }
  await prisma.userPreference.upsert({
    where: { userId: user.id },
    update: { notify },
    create: { userId: user.id, notify },
  });
  revalidatePath("/account");
}

export async function revokeOtherSessions(): Promise<void> {
  const user = await getSessionUser();
  if (!user) return;
  const jar = await cookies();
  const sid = Number(jar.get(SESSION_COOKIE)?.value);
  await prisma.userSession.updateMany({
    where: { userId: user.id, revokedAt: null, id: { not: sid } },
    data: { revokedAt: new Date() },
  });
  await prisma.auditLog.create({ data: { actorId: user.id, action: "revoke_sessions", targetType: "user", targetId: user.id, detail: "退出其他所有设备" } });
  revalidatePath("/account");
}
