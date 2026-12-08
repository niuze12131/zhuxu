/** 工作包状态分布环形图（纯 SVG） */
export function StatusDonut({ segments, total }: { segments: { code: string; name: string; count: number; color: string }[]; total: number }) {
  const R = 46;
  const C = 2 * Math.PI * R;
  const shown = segments.filter((s) => s.count > 0);
  let offset = 0;

  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 120 120" width="150" height="150" role="img" aria-label="工作包状态分布">
        <circle cx="60" cy="60" r={R} fill="none" stroke="var(--canvas-2)" strokeWidth="14" />
        {shown.map((s) => {
          const len = total > 0 ? (s.count / total) * C : 0;
          const dash = `${len} ${C - len}`;
          const el = (
            <circle
              key={s.code}
              cx="60" cy="60" r={R}
              fill="none"
              stroke={s.color}
              strokeWidth="14"
              strokeDasharray={dash}
              strokeDashoffset={-offset}
              transform="rotate(-90 60 60)"
            >
              <title>{`${s.name} ${s.count} 个`}</title>
            </circle>
          );
          offset += len;
          return el;
        })}
        <text x="60" y="57" textAnchor="middle" fontSize="18" fontWeight="700" fill="var(--text)">{total}</text>
        <text x="60" y="72" textAnchor="middle" fontSize="9.5" fill="var(--text-4)">工作包</text>
      </svg>
      <div className="donut-legend">
        {segments.map((s) => (
          <span key={s.code}>
            <i className="donut-dot" style={{ background: s.color }} />
            {s.name}
            <b>{s.count}</b>
          </span>
        ))}
      </div>
    </div>
  );
}
