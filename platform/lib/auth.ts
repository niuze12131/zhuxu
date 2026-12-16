import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/db";
import { hashSessionToken, isSessionToken, newSessionToken } from "@/lib/domain/session-token";

export const SESSION_COOKIE = "zx_session";
export { hashSessionToken, isSessionToken, newSessionToken };

const LAST_ACTIVE_THROTTLE_MS = 5 * 60 * 1000;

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
  const token = newSessionToken();
  const session = await prisma.userSession.create({
    data: { userId, device: meta.device, ip: meta.ip, lastActiveAt: new Date(), tokenHash: hashSessionToken(token) },
  });
  const jar = await cookies();
  const h = await headers();
  const proto =
    h.get("x-forwarded-proto") ??
    (h.get("x-forwarded-ssl") === "on" ? "https" : null);
  jar.set(SESSION_COOKIE, token, {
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
  // 只接受约定格式的随机令牌；旧版纯数字会话 id 直接作废，强制重新登录
  if (!isSessionToken(raw)) return null;
  const session = await prisma.userSession.findUnique({
    where: { tokenHash: hashSessionToken(raw) },
    include: { user: { include: { preference: true } } },
  });
  if (!session || session.revokedAt) return null;

  // 最近活跃时间节流更新（5 分钟内不重复写库），供「登录设备」与过期清理使用
  if (Date.now() - session.lastActiveAt.getTime() > LAST_ACTIVE_THROTTLE_MS) {
    await prisma.userSession
      .updateMany({ where: { id: session.id, revokedAt: null }, data: { lastActiveAt: new Date() } })
      .catch(() => {});
  }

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

/** 当前请求所属会话的数据库 id（用于「踢出其他设备」时排除自己） */
export async function currentSessionId(): Promise<number | null> {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (!isSessionToken(raw)) return null;
  const s = await prisma.userSession.findUnique({
    where: { tokenHash: hashSessionToken(raw) },
    select: { id: true, revokedAt: true },
  });
  return s && !s.revokedAt ? s.id : null;
}

export async function destroySession() {
  const jar = await cookies();
  const raw = jar.get(SESSION_COOKIE)?.value;
  if (isSessionToken(raw)) {
    await prisma.userSession.updateMany({
      where: { tokenHash: hashSessionToken(raw) },
      data: { revokedAt: new Date() },
    });
  }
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
