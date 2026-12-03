"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Hit = { group: string; label: string; meta?: string; href: string };

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[]>([]);
  const [idx, setIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKey);
    // 顶栏搜索框点击时也打开面板
    const onOpen = () => { setOpen((v) => !v); setQ(""); setIdx(0); };
    window.addEventListener("zhuxu:open-command", onOpen);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("zhuxu:open-command", onOpen);
    };
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 30);
    else { setQ(""); setHits([]); setIdx(0); }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(async () => {
      if (!q.trim()) { setHits([]); return; }
      const res = await fetch(`/api/search?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      setHits(data.hits ?? []);
      setIdx(0);
    }, 180);
    return () => clearTimeout(t);
  }, [q, open]);

  const go = useCallback((hit?: Hit) => {
    const h = hit ?? hits[idx];
    if (!h) return;
    setOpen(false);
    router.push(h.href);
  }, [hits, idx, router]);

  if (!open) return null;

  let group = "";
  return (
    <div className="pal-mask" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
      <div className="pal" role="dialog" aria-modal="true" aria-label="命令面板">
        <div className="pal-input">
          <input
            ref={inputRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setIdx((i) => Math.min(i + 1, hits.length - 1)); }
              if (e.key === "ArrowUp") { e.preventDefault(); setIdx((i) => Math.max(i - 1, 0)); }
              if (e.key === "Enter") { e.preventDefault(); go(); }
            }}
            placeholder="搜索工作包、台账或页面…"
          />
          <span className="pal-hint">Esc 关闭</span>
        </div>
        <div className="pal-list">
          {hits.length === 0 ? (
            <div className="pal-empty">{q ? "没有匹配结果" : "输入关键词开始搜索"}</div>
          ) : hits.map((h, i) => {
            const showGroup = h.group !== group;
            group = h.group;
            return (
              <div key={`${h.href}-${i}`}>
                {showGroup ? <div className="pal-group">{h.group}</div> : null}
                <button
                  className={`pal-item${i === idx ? " is-on" : ""}`}
                  onMouseEnter={() => setIdx(i)}
                  onClick={() => go(h)}
                >
                  <span className="pal-label">{h.label}</span>
                  {h.meta ? <span className="pal-meta mono">{h.meta}</span> : null}
                </button>
              </div>
            );
          })}
        </div>
        <div className="pal-foot">
          <span>↑↓ 选择</span>
          <span>↵ 打开</span>
          <span className="dim">⌘K 开关</span>
        </div>
      </div>
    </div>
  );
}
