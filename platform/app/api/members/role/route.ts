import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser, projectRole } from "@/lib/auth";
import { can } from "@/lib/domain/permissions";

export const dynamic = "force-dynamic";

/** 修改项目成员角色（供成员页下拉调用；服务端兜底最后一名 PM 保护） */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "登录已过期" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { projectId?: number; memberId?: number; role?: string };
  const projectId = Number(body.projectId);
  const memberId = Number(body.memberId);
  const roleCode = String(body.role ?? "");
  if (!projectId || !memberId || !roleCode) return NextResponse.json({ error: "参数不完整" }, { status: 400 });

  const m = await projectRole(user.id, projectId);
  if (!m || !can(m.role, "member.manage", { isAdmin: user.isAdmin })) {
    return NextResponse.json({ error: "只有项目经理可以管理成员" }, { status: 403 });
  }

  const member = await prisma.projectMember.findFirst({
    where: { id: memberId, projectId },
    select: { id: true, role: { select: { code: true } }, user: { select: { name: true } } },
  });
  if (!member) return NextResponse.json({ error: "成员不存在" }, { status: 404 });

  if (member.role.code === "pm" && roleCode !== "pm") {
    const otherPm = await prisma.projectMember.count({
      where: { projectId, role: { code: "pm" }, id: { not: member.id } },
    });
    if (otherPm === 0) return NextResponse.json({ error: "项目至少保留一名项目经理" }, { status: 400 });
  }

  const role = await prisma.role.findUnique({ where: { code: roleCode }, select: { id: true, name: true } });
  if (!role) return NextResponse.json({ error: "角色不存在" }, { status: 400 });

  await prisma.$transaction([
    prisma.projectMember.update({ where: { id: member.id }, data: { roleId: role.id } }),
    prisma.auditLog.create({
      data: { actorId: user.id, action: "change_member_role", targetType: "project", targetId: projectId, detail: `${member.user.name}: ${member.role.code} → ${roleCode}` },
    }),
  ]);

  return NextResponse.json({ ok: true, role: roleCode, roleName: role.name });
}
