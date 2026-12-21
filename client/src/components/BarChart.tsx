/**
 * BarChart — lightweight SVG bar chart, no external chart library needed.
 * Props:
 *   data: { label, value, color? }[]
 *   title: string
 *   valueLabel: string   e.g. "ETB" or "tickets"
 *   height: number       default 220
 */

type Bar = {
  label: string;
  value: number;
  color?: string;
};

type Props = {
  data: Bar[];
  title?: string;
  valueLabel?: string;
  height?: number;
};

const DEFAULT_COLOR = "#a855f7";
const MAX_BARS = 12; // truncate if more

export default function BarChart({ data, title, valueLabel = "", height = 220 }: Props) {
  const bars = data.slice(0, MAX_BARS);
  const maxVal = Math.max(...bars.map(b => b.value), 1);

  const W = 100; // per-bar slot width in px
  const svgWidth = Math.max(bars.length * W + 60, 300);
  const chartH = height - 60; // leave room for labels + title
  const barW = Math.min(W - 20, 48);

  return (
    <div style={{ width: "100%", overflowX: "auto" }}>
      {title && (
        <p style={{ fontSize: 14, fontWeight: 600, color: "#94a3b8", marginBottom: 12 }}>{title}</p>
      )}
      <svg width={svgWidth} height={height} style={{ display: "block" }}>
        {/* Y gridlines */}
        {[0, 0.25, 0.5, 0.75, 1].map(pct => {
          const y = 10 + chartH * (1 - pct);
          const val = Math.round(maxVal * pct);
          return (
            <g key={pct}>
              <line x1={48} x2={svgWidth - 8} y1={y} y2={y} stroke="rgba(255,255,255,0.06)" strokeWidth={1} />
              <text x={44} y={y + 4} textAnchor="end" fill="rgba(255,255,255,0.3)" fontSize={9}>
                {val >= 1000 ? `${(val / 1000).toFixed(1)}k` : val}
              </text>
            </g>
          );
        })}

        {/* Bars */}
        {bars.map((bar, i) => {
          const barH = Math.max(2, (bar.value / maxVal) * chartH);
          const x = 56 + i * W + (W - barW) / 2;
          const y = 10 + chartH - barH;
          const color = bar.color || DEFAULT_COLOR;

          return (
            <g key={i}>
              {/* Bar */}
              <rect x={x} y={y} width={barW} height={barH} rx={5} fill={color} opacity={0.85} />
              {/* Value label on top */}
              <text x={x + barW / 2} y={y - 5} textAnchor="middle" fill="rgba(255,255,255,0.7)" fontSize={10} fontWeight="600">
                {bar.value >= 1000 ? `${(bar.value / 1000).toFixed(1)}k` : bar.value}
              </text>
              {/* X label */}
              <text
                x={x + barW / 2} y={10 + chartH + 16}
                textAnchor="middle" fill="rgba(255,255,255,0.4)" fontSize={10}
                style={{ dominantBaseline: "middle" }}
              >
                {bar.label.length > 10 ? bar.label.slice(0, 9) + "…" : bar.label}
              </text>
            </g>
          );
        })}

        {/* Value label axis */}
        {valueLabel && (
          <text
            x={12} y={10 + chartH / 2}
            textAnchor="middle" fill="rgba(255,255,255,0.3)" fontSize={9}
            transform={`rotate(-90,12,${10 + chartH / 2})`}
          >
            {valueLabel}
          </text>
        )}
      </svg>
    </div>
  );
}
