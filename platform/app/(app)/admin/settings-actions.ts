"use server";

import { revalidatePath } from "next/cache";
import { setFlash } from "@/lib/flash";
import { redirect } from "next/navigation";
import { applyGlobalRole } from "@/lib/domain/global-role";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export type SettingsState = { ok?: boolean; error?: string; message?: string };

async function requireAdmin() {
  const user = await getSessionUser();
  if (!user?.isAdmin) return null;
  return user;
}

const orgSchema = z.object({
  name: z.string().trim().min(2, "组织全称至少 2 个字").max(80),
  shortName: z.string().trim().min(1, "简称不能为空").max(20),
  domain: z.string().trim().max(120).optional(),
  timezone: z.string().trim().min(1).max(60),
  locale: z.string().trim().min(2).max(20),
  defaultTemplate: z.enum(["standard", "light", "full"]),
  allowSelfRegister: z.enum(["0", "1"]),
  weeklyAutoEnabled: z.enum(["0", "1"]).default("0"),
  weeklyAutoWeekday: z.coerce.number().int().min(1).max(7).default(1),
  weeklyAutoTime: z.string().regex(/^\d{2}:\d{2}$/, "时间格式为 HH:mm").default("08:00"),
});

export async function saveOrganization(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const user = await requireAdmin();
  if (!user) return { error: "仅平台管理员可修改组织信息" };

  const parsed = orgSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "参数不合法" };
  const d = parsed.data;

  const data = {
    name: d.name,
    shortName: d.shortName,
    domain: d.domain || null,
    timezone: d.timezone,
    locale: d.locale,
    defaultTemplate: d.defaultTemplate,
    allowSelfRegister: d.allowSelfRegister === "1",
    weeklyAutoEnabled: d.weeklyAutoEnabled === "1",
    weeklyAutoWeekday: d.weeklyAutoWeekday,
    weeklyAutoTime: d.weeklyAutoTime,
  };
  await prisma.organization.upsert({ where: { id: 1 }, update: data, create: { id: 1, ...data } });
  await prisma.auditLog.create({ data: { actorId: user.id, action: "update_organization", targetType: "organization", targetId: 1, detail: d.name } });

  revalidatePath("/", "layout");
  return { ok: true, message: "组织信息已保存" };
}

const SKINS = ["default", "neon", "candy", "pop", "hud", "pixel", "matrix", "famicom", "paper", "snes"] as const;

export async function saveOrgAppearance(_prev: SettingsState, formData: FormData): Promise<SettingsState> {
  const user = await requireAdmin();
  if (!user) return { error: "仅平台管理员可修改全局外观" };

  const skin = String(formData.get("skin") ?? "pixel");
  const pxtheme = String(formData.get("pxtheme") ?? "paper");
  const allowedSkins = ["default", "neon", "candy", "pop", "hud", "pixel"];
  if (!allowedSkins.includes(skin)) return { error: "皮肤不存在" };
  const allowedPx = ["matrix", "famicom", "paper", "snes"];
  if (skin === "pixel" && !allowedPx.includes(pxtheme)) return { error: "像素主题不存在" };

  await prisma.organization.upsert({
    where: { id: 1 },
    update: { defaultSkin: skin, defaultPxTheme: skin === "pixel" ? pxtheme : "paper" },
    create: { id: 1, name: "筑序项目管理咨询", shortName: "筑序", defaultSkin: skin, defaultPxTheme: pxtheme },
  });
  await prisma.auditLog.create({
    data: { actorId: user.id, action: "update_org_appearance", targetType: "organization", targetId: 1, detail: `${skin}${skin === "pixel" ? "/" + pxtheme : ""}` },
  });

  revalidatePath("/", "layout");
  return { ok: true, message: "全局外观已保存（仅影响未自定义外观的用户）" };
}

void SKINS;

export async function toggleAdmin(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  if (!user) return;
  const id = Number(formData.get("userId"));
  if (id === user.id) return; // 不能取消自己

  const target = await prisma.user.findUnique({ where: { id }, select: { isAdmin: true, name: true } });
  if (!target) return;

  await prisma.$transaction([
    prisma.user.update({ where: { id }, data: { isAdmin: !target.isAdmin } }),
    prisma.auditLog.create({
      data: { actorId: user.id, action: "toggle_admin", targetType: "user", targetId: id, detail: `${target.name} → ${!target.isAdmin ? "管理员" : "普通成员"}` },
    }),
  ]);
  revalidatePath("/admin");
}

export async function toggleDisabled(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  if (!user) return;
  const id = Number(formData.get("userId"));
  if (id === user.id) return;

  const target = await prisma.user.findUnique({ where: { id }, select: { disabledAt: true, name: true } });
  if (!target) return;
  const next = target.disabledAt ? null : new Date();

  await prisma.$transaction([
    prisma.user.update({ where: { id }, data: { disabledAt: next } }),
    prisma.auditLog.create({
      data: { actorId: user.id, action: next ? "disable_user" : "enable_user", targetType: "user", targetId: id, detail: target.name },
    }),
  ]);
  revalidatePath("/admin");
}

const dictSchema = z.object({
  table: z.enum(["type", "status", "priority"]),
  id: z.coerce.number().int().positive(),
  name: z.string().trim().min(1, "名称不能为空").max(20),
  sort: z.coerce.number().int().min(0).max(999),
});

export async function saveDictItem(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  if (!user) return;
  const parsed = dictSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const { table, id, name, sort } = parsed.data;

  if (table === "type") await prisma.wpType.update({ where: { id }, data: { name, sort } });
  if (table === "status") await prisma.wpStatus.update({ where: { id }, data: { name, sort } });
  if (table === "priority") await prisma.priority.update({ where: { id }, data: { name, sort } });

  await prisma.auditLog.create({ data: { actorId: user.id, action: "update_dictionary", targetType: table, targetId: id, detail: name } });
  revalidatePath("/admin");
}

export type ResetLinkState = { link?: string; email?: string; error?: string };

export async function createResetLink(_prev: ResetLinkState, formData: FormData): Promise<ResetLinkState> {
  const user = await requireAdmin();
  if (!user) return { error: "仅管理员可生成重置链接" };
  const targetId = Number(formData.get("userId"));
  if (!targetId) return { error: "缺少账号" };

  const target = await prisma.user.findUnique({ where: { id: targetId }, select: { id: true, email: true } });
  if (!target) return { error: "账号不存在" };

  const { hashToken, newToken, RESET_TTL_MINUTES } = await import("@/lib/domain/account");
  const raw = newToken();

  await prisma.$transaction([
    prisma.passwordResetToken.create({
      data: { userId: target.id, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + RESET_TTL_MINUTES * 60_000) },
    }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "create_reset_link", targetType: "user", targetId: target.id, detail: target.email } }),
  ]);

  revalidatePath("/admin");
  // 直接把链接返回给页面展示，避免经过 URL 参数（编码/缓存问题会让链接失效）
  return { link: `/reset/${raw}`, email: target.email };
}

/** 设置账号的全局角色（含自己）；同步项目内角色 */
export async function saveGlobalRole(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  if (!user) return;
  const targetId = Number(formData.get("userId"));
  const role = String(formData.get("globalRole") ?? "");
  if (!targetId || !role) return;

  const res = await applyGlobalRole(user.id, targetId, role);
  if ("error" in res) await setFlash("error", res.error);
  else await setFlash("ok", `${res.name} 的全局角色已更新`);
  revalidatePath("/admin");
}
