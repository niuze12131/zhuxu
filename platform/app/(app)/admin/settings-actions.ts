"use server";

import { revalidatePath } from "next/cache";
import { setFlash } from "@/lib/flash";
import { redirect } from "next/navigation";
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

export async function createResetLink(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  if (!user) return;
  const targetId = Number(formData.get("userId"));
  if (!targetId) return;

  const target = await prisma.user.findUnique({ where: { id: targetId }, select: { id: true, email: true } });
  if (!target) return;

  const { hashToken, newToken, RESET_TTL_MINUTES } = await import("@/lib/domain/account");
  const raw = newToken();

  await prisma.$transaction([
    prisma.passwordResetToken.create({
      data: { userId: target.id, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + RESET_TTL_MINUTES * 60_000) },
    }),
    prisma.auditLog.create({ data: { actorId: user.id, action: "create_reset_link", targetType: "user", targetId: target.id, detail: target.email } }),
  ]);

  revalidatePath("/admin");
  redirect(`/admin?tab=members&reset=${encodeURIComponent(raw)}&email=${encodeURIComponent(target.email)}`);
}

/** 设置账号的全局角色（pm/member）；会影响其在所有项目里的项目角色 */
export async function saveGlobalRole(formData: FormData): Promise<void> {
  const user = await requireAdmin();
  if (!user) return;
  const targetId = Number(formData.get("userId"));
  const role = String(formData.get("globalRole") ?? "");
  if (!targetId || !["pm", "member", "viewer"].includes(role)) return;

  const target = await prisma.user.findUnique({ where: { id: targetId }, select: { name: true } });
  if (!target) return;

  const roles = await prisma.role.findMany({ where: { code: { in: ["pm", "member", "viewer"] } }, select: { code: true, id: true } });
  const roleIdOf = new Map(roles.map((r) => [r.code, r.id]));
  if (!roleIdOf.get("pm") || !roleIdOf.get("member") || !roleIdOf.get("viewer")) return;

  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: targetId }, data: { globalRole: role } });
    // 同步其已加入项目的角色；降级前确保项目里还有别的 PM
    const memberships = await tx.projectMember.findMany({ where: { userId: targetId }, select: { id: true, projectId: true } });
    for (const m of memberships) {
      if (role !== "pm") {
        const otherPm = await tx.projectMember.count({
          where: { projectId: m.projectId, role: { code: "pm" }, userId: { not: targetId } },
        });
        const isOnlyPm = otherPm === 0 && (await tx.projectMember.findUnique({ where: { id: m.id }, select: { role: { select: { code: true } } } }))?.role.code === "pm";
        if (isOnlyPm) continue; // 保留其 PM 身份，避免项目失去经理
      }
      await tx.projectMember.update({
        where: { id: m.id },
        data: { roleId: roleIdOf.get(role)! },
      });
    }
    await tx.auditLog.create({ data: { actorId: user.id, action: "change_global_role", targetType: "user", targetId, detail: `${target.name} → ${role}` } });
  });

  revalidatePath("/admin");
}
