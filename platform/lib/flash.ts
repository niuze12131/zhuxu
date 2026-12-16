import { cookies } from "next/headers";

type FlashKind = "ok" | "error" | "info";
type Flash = { kind: FlashKind; text: string };

const FLASH_COOKIE = "zx_flash";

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
