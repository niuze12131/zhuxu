import { cookies } from "next/headers";

export const SKIN_IDS = ["default", "neon", "candy", "pop", "hud", "pixel", "noel"] as const;
export const PX_IDS = ["paper", "matrix", "famicom", "snes"] as const;
export const DEFAULT_LOOK = { skin: "pixel", pxtheme: "paper" } as const;

export type Look = { skin: string; pxtheme: string };

/**
 * 记住的外观（皮肤 + 像素主题）。
 * 存在一个长期 Cookie 里，让登录页等「还没登录」的页面也能沿用用户自己的外观；
 * 登录后仍以 UserPreference 为准（未自定义则回到组织默认）。
 */
export const LOOK_COOKIE = "zx_look";
const LOOK_MAX_AGE = 60 * 60 * 24 * 90;

/** 规范化：未知皮肤回落到兜底，非 pixel 皮肤不带像素主题 */
export function normalizeLook(
  skin: string | null | undefined,
  pxtheme: string | null | undefined,
  fallback: Look = DEFAULT_LOOK
): Look {
  const s = skin && (SKIN_IDS as readonly string[]).includes(skin) ? skin : fallback.skin;
  if (s !== "pixel") return { skin: s, pxtheme: "" };
  const px = pxtheme && (PX_IDS as readonly string[]).includes(pxtheme) ? pxtheme : "paper";
  return { skin: s, pxtheme: px };
}

/** Cookie 值形如 `pixel:paper` / `neon:`；非法值返回 null */
export function parseLookCookie(raw: string | null | undefined): Look | null {
  if (!raw) return null;
  const [skin, pxtheme = ""] = raw.split(":");
  if (!(SKIN_IDS as readonly string[]).includes(skin)) return null;
  if (skin === "pixel" && !(PX_IDS as readonly string[]).includes(pxtheme)) return null;
  return skin === "pixel" ? { skin, pxtheme } : { skin, pxtheme: "" };
}

export function formatLook(look: Look): string {
  return `${look.skin}:${look.pxtheme}`;
}

export async function readLookCookie(): Promise<Look | null> {
  const jar = await cookies();
  return parseLookCookie(jar.get(LOOK_COOKIE)?.value);
}

export async function rememberLook(look: Look): Promise<void> {
  const jar = await cookies();
  jar.set(LOOK_COOKIE, formatLook(normalizeLook(look.skin, look.pxtheme)), {
    path: "/",
    maxAge: LOOK_MAX_AGE,
    sameSite: "lax",
    httpOnly: true,
  });
}

export async function forgetLook(): Promise<void> {
  const jar = await cookies();
  jar.delete(LOOK_COOKIE);
}
