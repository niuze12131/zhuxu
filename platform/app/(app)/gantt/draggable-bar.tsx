"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { shiftWorkPackageDates } from "./actions";

/**
 * 甘特条拖拽改期：横向拖动整条，按天吸附，松手即保存。
 *
 * 为什么自己写而不是引库：只需要「整条平移 + 吸附」这一种手势，
 * 引一个拖拽库会连带把手势冲突、可访问性、样式重置都带进来。
 * 键盘用户走详情页改日期，这里只做增强（role/tabIndex 不设为可操作控件，避免半吊子的键盘支持）。
 */
export function DraggableBar({
  wpId,
  code,
  title,
  left,
  width,
  color,
  opacity,
  totalDays,
  canDrag,
}: {
  wpId: number;
  code: string;
  title: string;
  left: number;
  width: number;
  color: string;
  opacity: number;
  totalDays: number;
  canDrag: boolean;
}) {
  const router = useRouter();
  const drag = useRef<{ x: number; pxPerDay: number } | null>(null);
  const [dx, setDx] = useState(0);
  const [moved, setMoved] = useState(0);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const baseStyle = {
    position: "absolute" as const,
    top: 8,
    height: 12,
    borderRadius: 3,
    left: `${left}%`,
    width: `${width}%`,
    background: color,
    opacity,
  };

  if (!canDrag) return <span data-drag-wp={wpId} title={`${code} ${title}`} style={baseStyle} />;

  async function onPointerDown(e: React.PointerEvent<HTMLSpanElement>) {
    if (e.button !== 0) return;
    const el = e.currentTarget;
    const track = el.parentElement;
    if (!track) return;
    const pxPerDay = track.clientWidth / totalDays;
    if (!Number.isFinite(pxPerDay) || pxPerDay <= 0) return;
    el.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, pxPerDay };
    setDragging(true);
    setDx(0);
    setMoved(0);
    setError(null);
  }

  function onPointerMove(e: React.PointerEvent<HTMLSpanElement>) {
    if (!drag.current) return;
    const delta = e.clientX - drag.current.x;
    setDx(delta);
    setMoved(Math.round(delta / drag.current.pxPerDay));
  }

  async function onPointerUp(e: React.PointerEvent<HTMLSpanElement>) {
    if (!drag.current) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    const days = Math.round(dx / drag.current.pxPerDay);
    drag.current = null;
    setDragging(false);
    if (days === 0) {
      setDx(0);
      setMoved(0);
      return;
    }
    setBusy(true);
    const res = await shiftWorkPackageDates(wpId, days);
    setBusy(false);
    if (res.error) {
      setError(res.error);
      setDx(0);
      setMoved(0);
      return;
    }
    setDx(0);
    setMoved(0);
    router.refresh();
  }

  return (
    <>
      <span
        data-drag-wp={wpId}
        title={`${code} ${title}${canDrag ? "（拖动可整体改期）" : ""}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        style={{
          ...baseStyle,
          transform: `translateX(${dx}px)`,
          transition: dragging ? "none" : "transform 120ms ease",
          cursor: busy ? "progress" : "grab",
          touchAction: "none",
          outline: moved !== 0 ? "2px solid var(--brand)" : undefined,
          outlineOffset: 1,
        }}
      />
      {moved !== 0 ? (
        <span
          className="tiny"
          style={{
            position: "absolute",
            top: -4,
            left: `${left}%`,
            transform: `translateX(${dx}px)`,
            background: "var(--ink-900)",
            color: "#fff",
            padding: "1px 6px",
            borderRadius: 3,
            whiteSpace: "nowrap",
            pointerEvents: "none",
            zIndex: 2,
          }}
        >
          {moved > 0 ? `推迟 ${moved} 天` : `提前 ${-moved} 天`}
        </span>
      ) : null}
      {error ? (
        <span
          className="tiny"
          style={{ position: "absolute", top: 22, left: `${left}%`, color: "var(--red)", whiteSpace: "nowrap" }}
        >
          {error}
        </span>
      ) : null}
    </>
  );
}
