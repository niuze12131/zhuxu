/**
 * 极简趋势图：两根柱（新增/关闭）+ 一条折线（累计未关闭）。
 * 不依赖图表库，直接输出 SVG，便于打印与导出截图。
 */
export function TrendChart({
  labels,
  opened,
  closed,
  openTotal,
}: {
  labels: string[];
  opened: number[];
  closed: number[];
  openTotal: number[];
}) {
  const W = 720;
  const H = 230;
  const pad = { l: 34, r: 12, t: 16, b: 50 };
  const n = Math.max(1, labels.length);
  const maxBar = Math.max(1, ...opened, ...closed);
  const maxLine = Math.max(1, ...openTotal);
  const innerW = W - pad.l - pad.r;
  const innerH = H - pad.t - pad.b;
  const groupW = innerW / n;
  const barW = Math.min(22, groupW / 3);

  const yBar = (v: number) => pad.t + innerH - (v / maxBar) * innerH;
  const yLine = (v: number) => pad.t + innerH - (v / maxLine) * innerH;
  const linePts = openTotal.map((v, i) => `${pad.l + groupW * i + groupW / 2},${yLine(v)}`).join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="漏洞趋势图">
      {[0, 0.5, 1].map((t) => (
        <line key={t} x1={pad.l} x2={W - pad.r} y1={pad.t + innerH * t} y2={pad.t + innerH * t} stroke="var(--line)" strokeDasharray="3 4" />
      ))}
      <text x={4} y={pad.t + 4} fontSize="10" fill="var(--text-4)">{maxBar}</text>
      <text x={4} y={pad.t + innerH} fontSize="10" fill="var(--text-4)">0</text>

      {labels.map((label, i) => {
        const cx = pad.l + groupW * i + groupW / 2;
        const o = opened[i] ?? 0;
        const c = closed[i] ?? 0;
        return (
          <g key={label}>
            <rect x={cx - barW - 2} y={yBar(o)} width={barW} height={pad.t + innerH - yBar(o)} rx={2} fill="var(--brand)" opacity={0.75} />
            <rect x={cx + 2} y={yBar(c)} width={barW} height={pad.t + innerH - yBar(c)} rx={2} fill="var(--amber)" opacity={0.8} />
            <text x={cx} y={H - 30} fontSize="10.5" textAnchor="middle" fill="var(--text-3)">{label}</text>
          </g>
        );
      })}

      <polyline points={linePts} fill="none" stroke="var(--red)" strokeWidth={1.8} />
      {openTotal.map((v, i) => (
        <circle key={i} cx={pad.l + groupW * i + groupW / 2} cy={yLine(v)} r={3} fill="var(--red)" />
      ))}

      <g transform={`translate(${pad.l}, ${H - 10})`}>
        <rect x={0} y={-8} width={8} height={8} fill="var(--brand)" opacity={0.75} />
        <text x={12} y={0} fontSize="10" fill="var(--text-3)">新增</text>
        <rect x={52} y={-8} width={8} height={8} fill="var(--amber)" opacity={0.8} />
        <text x={64} y={0} fontSize="10" fill="var(--text-3)">关闭</text>
        <line x1={104} x2={118} y1={-4} y2={-4} stroke="var(--red)" strokeWidth={2} />
        <text x={122} y={0} fontSize="10" fill="var(--text-3)">累计未关闭</text>
      </g>
    </svg>
  );
}
