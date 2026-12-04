"use client";

import { useEffect, useState } from "react";

const FLASH_COOKIE = "zx_flash";

type Msg = { kind: "ok" | "error" | "info"; text: string } | null;

function readCookie(): Msg {
  const hit = document.cookie.split("; ").find((x) => x.startsWith(`${FLASH_COOKIE}=`));
  if (!hit) return null;
  const raw = decodeURIComponent(hit.slice(FLASH_COOKIE.length + 1));
  document.cookie = `${FLASH_COOKIE}=; Max-Age=0; path=/`;
  try {
    const parsed = JSON.parse(raw) as { kind?: string; text?: string };
    if (!parsed?.text) return null;
    return { kind: (parsed.kind as "ok" | "error" | "info") ?? "info", text: parsed.text };
  } catch {
    return null;
  }
}

/** 全局一次性提示：轮询 cookie，动作执行后自动弹出，4 秒后消失 */
export function FlashToast() {
  const [msg, setMsg] = useState<Msg>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      const next = readCookie();
      if (next) setMsg(next);
    }, 600);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!msg) return;
    const t = setTimeout(() => setMsg(null), 4000);
    return () => clearTimeout(t);
  }, [msg]);

  if (!msg) return null;

  const color = msg.kind === "error" ? "var(--red)" : msg.kind === "ok" ? "var(--brand)" : "var(--text-2)";

  return (
    <div className="flash-toast" role="status" style={{ borderColor: color }}>
      <span style={{ color }}>{msg.kind === "error" ? "✕" : "✓"}</span>
      <span style={{ flex: 1 }}>{msg.text}</span>
      <button className="icon-btn" onClick={() => setMsg(null)} aria-label="关闭提示">×</button>
    </div>
  );
}
