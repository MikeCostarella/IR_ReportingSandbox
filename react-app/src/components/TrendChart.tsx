/**
 * Grouped column chart for a measure across terms, one column per series
 * (e.g. UG/GR headcount by term). Plain SVG, values labelled on top.
 */
export interface Series { name: string; values: number[]; color: string }

interface Props { categories: string[]; series: Series[]; title?: string; format?: (v: number) => string }

export default function TrendChart({ categories, series, title, format = (v) => v.toLocaleString("en-US") }: Props) {
  const width = 640;
  const height = 220;
  const padL = 10, padR = 10, padT = 22, padB = 34;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const groupW = plotW / categories.length;
  const barW = Math.min(44, (groupW - 16) / series.length);
  return (
    <svg className="trendchart" viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label={title ?? "trend chart"}>
      {title && <title>{title}</title>}
      <line x1={padL} x2={width - padR} y1={padT + plotH} y2={padT + plotH} className="tc-axis" />
      {categories.map((c, ci) => {
        const gx = padL + ci * groupW + (groupW - barW * series.length) / 2;
        return (
          <g key={c}>
            {series.map((s, si) => {
              const v = s.values[ci] ?? 0;
              const bh = (v / max) * plotH;
              const x = gx + si * barW;
              const y = padT + plotH - bh;
              return (
                <g key={s.name}>
                  <rect x={x + 1} y={y} width={barW - 2} height={bh} rx={2} style={{ fill: s.color }}>
                    <title>{`${c} — ${s.name}: ${format(v)}`}</title>
                  </rect>
                  <text x={x + barW / 2} y={y - 4} textAnchor="middle" className="tc-value">{format(v)}</text>
                </g>
              );
            })}
            <text x={padL + ci * groupW + groupW / 2} y={padT + plotH + 16} textAnchor="middle" className="tc-cat">{c}</text>
          </g>
        );
      })}
      <g transform={`translate(${padL} ${height - 8})`}>
        {series.map((s, i) => (
          <g key={s.name} transform={`translate(${i * 120} 0)`}>
            <rect x={0} y={-9} width={10} height={10} rx={2} style={{ fill: s.color }} />
            <text x={14} y={0} className="tc-legend">{s.name}</text>
          </g>
        ))}
      </g>
    </svg>
  );
}
