import { cookies } from "next/headers";
import { prisma } from "@/lib/db";

export const SESSION_COOKIE = "zx_session";

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  isAdmin: boolean;
  skin: string;
  pxtheme: string;
};

export async function createSession(userId: number, meta: { device: string; ip: string }) {
  const session = await prisma.userSession.create({
    data: { userId, device: meta.device, ip: meta.ip, lastActiveAt: new Date() },
  });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, String(session.id), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: 60 * 60 * 24 * 7,
  });
  return session;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const session = await prisma.userSession.findUnique({
    where: { id: Number(raw) },
    include: { user: { include: { preference: true } } },
  });
  if (!session || session.revokedAt) return null;
  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    isAdmin: session.user.isAdmin,
    skin: session.user.preference?.skin ?? "pixel",
    pxtheme: session.user.preference?.pxtheme ?? "paper",
  };
}

export async function destroySession() {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (raw) await prisma.userSession.update({ where: { id: Number(raw) }, data: { revokedAt: new Date() } });
  jar.delete(SESSION_COOKIE);
}

/** 当前用户在某项目的角色；未加入返回 null */
export async function projectRole(userId: number, projectId: number) {
  const m = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
    include: { role: true },
  });
  return m ? { role: m.role.code as "pm" | "member" | "viewer", memberId: m.id } : null;
}
