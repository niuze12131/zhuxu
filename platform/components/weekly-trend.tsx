/**
 * 近 8 周工作包新增 / 完成趋势（纯 SVG，无图表库）。
 */
export function WeeklyTrend({ labels, created, done }: { labels: string[]; created: number[]; done: number[] }) {
  const W = 1080;
  const H = 260;
  const pad = { l: 36, r: 16, t: 18, b: 30 };
  const n = labels.length;
  const max = Math.max(1, ...created, ...done);
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const step = innerW / Math.max(1, n - 1);
  const x = (i: number) => pad.l + step * i;
  const y = (v: number) => pad.t + innerH - (v / max) * innerH;

  const line = (arr: number[]) => arr.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  const area = (arr: number[]) =>
    `M ${x(0)},${pad.t + innerH} ` + arr.map((v, i) => `L ${x(i)},${y(v)}`).join(" ") + ` L ${x(n - 1)},${pad.t + innerH} Z`;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="近 8 周完成趋势" className="trend-svg">
      <defs>
        <linearGradient id="trend-done-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.22" />
          <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
        </linearGradient>
      </defs>

      {[0, 0.5, 1].map((t) => (
        <line key={t} x1={pad.l} x2={W - pad.r} y1={pad.t + innerH * t} y2={pad.t + innerH * t} stroke="var(--line-3)" strokeDasharray="3 5" />
      ))}
      <text x={4} y={pad.t + 4} fontSize="10" fill="var(--text-4)">{max}</text>
      <text x={4} y={pad.t + innerH} fontSize="10" fill="var(--text-4)">0</text>

      <path d={area(done)} fill="url(#trend-done-fill)" />
      <polyline points={line(created)} fill="none" stroke="var(--amber)" strokeWidth="1.6" strokeDasharray="5 4" opacity="0.85" />
      <polyline points={line(done)} fill="none" stroke="var(--brand)" strokeWidth="2" />
      {done.map((v, i) => (
        <g key={`d${i}`}>
          <circle cx={x(i)} cy={y(v)} r="3.2" fill="var(--brand)" stroke="var(--paper)" strokeWidth="1.4" />
          <title>{`${labels[i]} 完成 ${v} 个`}</title>
        </g>
      ))}
      {created.map((v, i) => (
        <circle key={`c${i}`} cx={x(i)} cy={y(v)} r="2.4" fill="var(--amber)" stroke="var(--paper)" strokeWidth="1.2">
          <title>{`${labels[i]} 新增 ${v} 个`}</title>
        </circle>
      ))}

      {labels.map((l, i) => (
        <text key={l} x={x(i)} y={H - 8} fontSize="10.5" textAnchor="middle" fill="var(--text-3)">{l}</text>
      ))}
    </svg>
  );
}
