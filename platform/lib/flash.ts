import { cookies } from "next/headers";

export type FlashKind = "ok" | "error" | "info";
export type Flash = { kind: FlashKind; text: string };

export const FLASH_COOKIE = "zx_flash";

/** 在 server action 里写一次性提示；页面渲染后由客户端清除 */
export async function setFlash(kind: FlashKind, text: string) {
  const jar = await cookies();
  jar.set(FLASH_COOKIE, JSON.stringify({ kind, text } satisfies Flash), {
    path: "/",
    maxAge: 30,
    sameSite: "lax",
    httpOnly: false, // 客户端轮询读取后清除
  });
}

export async function readFlash(): Promise<Flash | null> {
  const jar = await cookies();
  const raw = jar.get(FLASH_COOKIE)?.value;
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Flash;
    if (!parsed?.text) return null;
    return parsed;
  } catch {
    return null;
  }
}
