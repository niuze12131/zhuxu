import { NextResponse, type NextRequest } from "next/server";

const PUBLIC = ["/login", "/register", "/invite", "/forgot", "/reset", "/api/health"];

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(p + "/"))) return NextResponse.next();
  if (pathname.startsWith("/_next") || pathname.startsWith("/favicon") || pathname.startsWith("/assets") || pathname.startsWith("/christmas") || pathname.startsWith("/fonts")) {
    return NextResponse.next();
  }
  // 只放行约定格式的随机令牌；旧版纯数字会话 id 直接当未登录（真正校验在 getSessionUser）
  const token = req.cookies.get("zx_session")?.value ?? "";
  const ok = /^[A-Za-z0-9_-]{43}$/.test(token);
  if (!ok) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
