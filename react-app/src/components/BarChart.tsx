/**
 * Small horizontal bar chart drawn as plain SVG — no library. One measure
 * across a handful of categories; values labelled directly so there is no
 * axis to read. Keeps a single hue (fleet cyan) unless a row supplies its own.
 * Each row carries a hover explanation (data-tip, shown by HoverTip): the
 * row's hint when it has one, otherwise its full label and value.
 */
export interface Bar { label: string; value: number; color?: string; hint?: string }

interface Props { bars: Bar[]; max?: number; height?: number; format?: (v: number) => string; title?: string }

export default function BarChart({ bars, max, height = 22, format = (v) => v.toLocaleString("en-US"), title }: Props) {
  const m = max ?? Math.max(1, ...bars.map((b) => b.value));
  const labelW = 150;
  const valueW = 70;
  const width = 560;
  const plotW = width - labelW - valueW;
  const rowH = height + 6;
  const h = bars.length * rowH + 4;
  return (
    <svg className="barchart" viewBox={`0 0 ${width} ${h}`} width="100%" role="img" aria-label={title ?? "bar chart"}>
      {bars.map((b, i) => {
        const y = 2 + i * rowH;
        const w = Math.max(0, (b.value / m) * plotW);
        return (
          <g key={b.label} transform={`translate(0 ${y})`} data-tip={b.hint ?? `${b.label}: ${format(b.value)}`}>
            <text x={labelW - 8} y={height / 2} dominantBaseline="middle" textAnchor="end" className="bc-label">
              {b.label.length > 22 ? b.label.slice(0, 21) + "…" : b.label}
            </text>
            <rect x={labelW} y={0} width={plotW} height={height} className="bc-track" rx={3} />
            <rect x={labelW} y={0} width={w} height={height} rx={3} className="bc-bar" style={b.color ? { fill: b.color } : undefined} />
            <text x={labelW + w + 6} y={height / 2} dominantBaseline="middle" className="bc-value">{format(b.value)}</text>
          </g>
        );
      })}
    </svg>
  );
}
