import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { applyGlobalRole } from "@/lib/domain/global-role";

export const dynamic = "force-dynamic";

/** 平台管理员修改任意账号（含自己）的全局角色 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "登录已过期" }, { status: 401 });

  const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { isAdmin: true } });
  if (!dbUser?.isAdmin) return NextResponse.json({ error: "仅平台管理员可操作" }, { status: 403 });

  const body = (await req.json().catch(() => ({}))) as { userId?: number; globalRole?: string };
  const targetId = Number(body.userId);
  const role = String(body.globalRole ?? "");
  if (!targetId || !role) return NextResponse.json({ error: "参数不完整" }, { status: 400 });

  const res = await applyGlobalRole(user.id, targetId, role);
  if ("error" in res) return NextResponse.json({ error: res.error }, { status: 400 });
  return NextResponse.json({ ok: true, name: res.name });
}
