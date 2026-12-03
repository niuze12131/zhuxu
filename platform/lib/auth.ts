import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/db";

export const SESSION_COOKIE = "zx_session";

export type SessionUser = {
  id: number;
  name: string;
  email: string;
  username: string | null;
  globalRole: "pm" | "member";
  avatarKey: string | null;
  isAdmin: boolean;
  /** null = 未自定义外观，继承组织默认 */
  skin: string | null;
  pxtheme: string | null;
};

/**
 * 会话 Cookie 是否加 Secure：
 * - COOKIE_SECURE=1/0 显式指定
 * - 未指定时按请求协议判断：https（含反代 X-Forwarded-Proto）才加，http 不加
 * 否则纯 HTTP 访问时浏览器会丢弃 Secure Cookie，表现为「点登录没反应」。
 */
export function shouldSecureCookie(proto: string | null | undefined, env = process.env.COOKIE_SECURE) {
  if (env === "1" || env === "true") return true;
  if (env === "0" || env === "false") return false;
  return (proto ?? "http").toLowerCase().startsWith("https");
}

export async function createSession(userId: number, meta: { device: string; ip: string }) {
  const session = await prisma.userSession.create({
    data: { userId, device: meta.device, ip: meta.ip, lastActiveAt: new Date() },
  });
  const jar = await cookies();
  const h = await headers();
  const proto =
    h.get("x-forwarded-proto") ??
    (h.get("x-forwarded-ssl") === "on" ? "https" : null);
  jar.set(SESSION_COOKIE, String(session.id), {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldSecureCookie(proto),
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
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
    username: session.user.username ?? null,
    globalRole: (session.user.globalRole as "pm" | "member") ?? "member",
    avatarKey: session.user.avatarKey ?? null,
    isAdmin: session.user.isAdmin,
    skin: session.user.preference?.skinCustomized ? session.user.preference.skin : null,
    pxtheme: session.user.preference?.skinCustomized ? session.user.preference.pxtheme : null,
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
