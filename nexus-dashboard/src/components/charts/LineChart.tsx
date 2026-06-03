/** 複数系列の折れ線グラフ（SVG）。異常スコア推移（DB-12）等に使用。 */
interface Series {
  label: string;
  data: number[];
  color: string;
}

interface Props {
  series: Series[];
  width?: number;
  height?: number;
  yMin?: number;
  yMax?: number;
  /** 閾値線（色付き水平線） */
  thresholds?: { value: number; color: string; label?: string }[];
}

export function LineChart({ series, width = 520, height = 180, yMin, yMax, thresholds = [] }: Props) {
  const pad = { top: 10, right: 12, bottom: 18, left: 34 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const all = series.flatMap((s) => s.data);
  const min = yMin ?? Math.min(...all, ...thresholds.map((t) => t.value));
  const max = yMax ?? Math.max(...all, ...thresholds.map((t) => t.value));
  const range = max - min || 1;
  const n = Math.max(...series.map((s) => s.data.length), 2);

  const xAt = (i: number) => pad.left + (i / (n - 1)) * innerW;
  const yAt = (v: number) => pad.top + innerH - ((v - min) / range) * innerH;

  const ticks = [min, min + range / 2, max];

  return (
    <svg width="100%" viewBox={`0 0 ${width} ${height}`} className="linechart" preserveAspectRatio="none">
      {/* グリッド & Y 軸ラベル */}
      {ticks.map((t, i) => (
        <g key={i}>
          <line x1={pad.left} y1={yAt(t)} x2={width - pad.right} y2={yAt(t)} stroke="#1e293b" strokeWidth={1} />
          <text x={4} y={yAt(t) + 3} fontSize={9} fill="#64748b">
            {t.toFixed(t < 10 ? 2 : 0)}
          </text>
        </g>
      ))}
      {/* 閾値線 */}
      {thresholds.map((t, i) => (
        <g key={`th-${i}`}>
          <line
            x1={pad.left}
            y1={yAt(t.value)}
            x2={width - pad.right}
            y2={yAt(t.value)}
            stroke={t.color}
            strokeWidth={1}
            strokeDasharray="4 3"
            opacity={0.8}
          />
        </g>
      ))}
      {/* 系列 */}
      {series.map((s) => {
        const pts = s.data.map((v, i) => `${xAt(i).toFixed(1)},${yAt(v).toFixed(1)}`).join(" ");
        return <polyline key={s.label} points={pts} fill="none" stroke={s.color} strokeWidth={1.8} />;
      })}
    </svg>
  );
}
