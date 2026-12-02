"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { registerSchema } from "@/lib/domain/account";

export type RegisterState = { error?: string };

export async function register(_prev: RegisterState, formData: FormData): Promise<RegisterState> {
  const org = await prisma.organization.findUnique({ where: { id: 1 }, select: { allowSelfRegister: true } });
  if (org && !org.allowSelfRegister) return { error: "当前未开放自助注册，请联系管理员开通账号" };

  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const exists = await prisma.user.findUnique({ where: { email: d.email }, select: { id: true } });
  if (exists) return { error: "该邮箱已注册，请直接登录或联系管理员" };

  const hash = await bcrypt.hash(d.password, 10);
  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: { name: d.name, email: d.email, passwordHash: hash, disabledAt: new Date() },
      select: { id: true },
    });
    await tx.auditLog.create({
      data: { actorId: user.id, action: "self_register", targetType: "user", targetId: user.id, detail: `${d.email}（待开通）` },
    });
    return user;
  });

  void created;
  redirect("/login?pending=1");
}
