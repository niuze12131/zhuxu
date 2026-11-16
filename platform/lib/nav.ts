/** 登录后跳转白名单：只允许站内绝对路径，挡掉 //evil.com 与 /login 自跳 */
export function safeNext(next: string | undefined | null) {
  if (!next) return "/dashboard";
  if (!next.startsWith("/") || next.startsWith("//")) return "/dashboard";
  if (next.startsWith("/login")) return "/dashboard";
  return next;
}
