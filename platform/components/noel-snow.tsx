import type { CSSProperties } from "react";

/**
 * 圣诞 · 灯火外观的飘雪粒子。
 * 纯 CSS 动画（无 JS）；只在 data-skin=noel 时由根布局渲染。
 * 大小、下落时长、横向漂移、摆动、旋转、透明度和模糊都逐片随机，
 * 用负 animation-delay 把雪花分布到整段下落轨迹上。
 */
type Flake = {
  x: number;
  size: number;
  duration: number;
  delay: number;
  drift: number;
  sway: number;
  swayDuration: number;
  swayDelay: number;
  rotation: number;
  opacity: number;
  blur: number;
  crystal: boolean;
};

const rand = (() => {
  let seed = 0x9e3779b9;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
})();

const FLAKES: Flake[] = Array.from({ length: 84 }, (_, i) => {
  // 0 远 / 1 中 / 2 近 / 3 虚焦近景
  const depth = i >= 78 ? 3 : i < 30 ? 0 : i < 58 ? 1 : 2;
  const crystal = depth > 0 && depth < 3 && rand() < (depth === 2 ? 0.45 : 0.22);
  const baseSize =
    depth === 0 ? 2.2 + rand() * 2.8
    : depth === 1 ? 3.8 + rand() * 3.5
    : depth === 2 ? 6 + rand() * 6
    : 14 + rand() * 8;
  const size = crystal ? Math.max(6, baseSize + 2.5) : baseSize;
  const duration =
    depth === 0 ? 18 + rand() * 8
    : depth === 1 ? 13 + rand() * 7
    : depth === 2 ? 9 + rand() * 6
    : 14 + rand() * 9;
  const dir = i % 2 === 0 ? -1 : 1; // 左右都有，避免统一方向
  const drift =
    depth === 0 ? 2 + rand() * 4
    : depth === 1 ? 5 + rand() * 9
    : depth === 2 ? 8 + rand() * 14
    : 6 + rand() * 10;
  const sway = depth === 0 ? 3 + rand() * 5 : depth === 1 ? 5 + rand() * 9 : depth === 2 ? 8 + rand() * 15 : 10 + rand() * 14;
  const swayDuration = 3.4 + rand() * 4.6;
  const rotation = (rand() * 2 - 1) * (depth === 2 ? 160 : 80);
  const opacity =
    depth === 0 ? 0.34 + rand() * 0.28
    : depth === 1 ? 0.55 + rand() * 0.3
    : depth === 2 ? 0.72 + rand() * 0.26
    : 0.16 + rand() * 0.16;
  const blur =
    depth === 0 ? 0.6 + rand() * 0.8
    : depth === 1 ? 0.3 + rand() * 0.5
    : depth === 2 ? (crystal ? 0 : rand() * 0.35)
    : 2.4 + rand() * 1.6;
  return {
    x: rand() * 100,
    size,
    duration,
    delay: -rand() * duration,
    drift: dir * drift,
    sway,
    swayDuration,
    swayDelay: -rand() * swayDuration,
    rotation,
    opacity,
    blur,
    crystal,
  };
});

export function NoelSnow() {
  return (
    <div className="noel-snow" aria-hidden="true">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className={`noel-snow-flake${f.crystal ? " is-crystal" : ""}`}
          style={{
            "--x": `${f.x}%`,
            "--s": `${f.size}px`,
            "--d": `${f.duration}s`,
            "--delay": `${f.delay}s`,
            "--dx": `${f.drift}vw`,
            "--sway": `${f.sway}px`,
            "--sd": `${f.swayDuration}s`,
            "--sdelay": `${f.swayDelay}s`,
            "--rot": `${f.rotation}deg`,
            "--o": f.opacity,
            "--b": `${f.blur}px`,
          } as CSSProperties}
        >
          <i />
        </span>
      ))}
    </div>
  );
}
