import { createHash, randomBytes } from "node:crypto";

/**
 * 会话令牌：32 字节随机数的 base64url（43 字符）。
 * 约定格式之外的取值（尤其是旧版的自增数字 id）一律视为未登录。
 */
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export function isSessionToken(raw: string | null | undefined): raw is string {
  return typeof raw === "string" && TOKEN_RE.test(raw);
}

export function newSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

/** 令牌只以 sha256 落库：即便数据库被读走，也无法反推可用的 Cookie */
export function hashSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
