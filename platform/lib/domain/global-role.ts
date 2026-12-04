import { prisma } from "@/lib/db";

export const GLOBAL_ROLES = ["pm", "member", "viewer"] as const;
export type GlobalRole = (typeof GLOBAL_ROLES)[number];

/**
 * 修改账号的全局角色，并同步其已加入项目的项目角色。
 * 若降级会让某项目失去唯一的项目经理，则保留其 PM 身份。
 */
export async function applyGlobalRole(actorId: number, targetId: number, role: string): Promise<{ ok: true; name: string } | { error: string }> {
  if (!(GLOBAL_ROLES as readonly string[]).includes(role)) return { error: "角色不合法" };

  const target = await prisma.user.findUnique({ where: { id: targetId }, select: { name: true } });
  if (!target) return { error: "账号不存在" };

  const roles = await prisma.role.findMany({
    where: { code: { in: [...GLOBAL_ROLES] } },
    select: { code: true, id: true },
  });
  const roleIdOf = new Map(roles.map((r) => [r.code, r.id]));
  if (!roleIdOf.get(role)) return { error: "角色字典缺失，请先在平台设置维护" };

  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: targetId }, data: { globalRole: role } });

    const memberships = await tx.projectMember.findMany({
      where: { userId: targetId },
      select: { id: true, projectId: true, role: { select: { code: true } } },
    });

    for (const m of memberships) {
      if (role === "pm") {
        await tx.projectMember.update({ where: { id: m.id }, data: { roleId: roleIdOf.get("pm")! } });
        continue;
      }
      // 降级：若该成员是项目里唯一 PM，则保留 PM 避免项目失去经理
      if (m.role.code === "pm") {
        const otherPm = await tx.projectMember.count({
          where: { projectId: m.projectId, role: { code: "pm" }, userId: { not: targetId } },
        });
        if (otherPm === 0) continue;
      }
      await tx.projectMember.update({ where: { id: m.id }, data: { roleId: roleIdOf.get(role)! } });
    }

    await tx.auditLog.create({
      data: { actorId, action: "change_global_role", targetType: "user", targetId, detail: `${target.name} → ${role}` },
    });
  });

  return { ok: true, name: target.name };
}
