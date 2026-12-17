import { CAL_END, CAL_ITEMS, CAL_LANES, CAL_START, type CalItem } from "../data/calendar";

const W = 1320, GUTTER = 190, ROW = 26, PAD = 8, TOP = 30;
const DAY = 86400000;
const t0 = Date.parse(CAL_START), t1 = Date.parse(CAL_END);
const x = (iso: string | number) => GUTTER + ((typeof iso === "number" ? iso : Date.parse(iso)) - t0) / (t1 - t0) * (W - GUTTER);
const fmt = (ms: number) => new Date(ms).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/** The hover for one item, in the sections HoverTip draws. */
function tip(it: CalItem): string {
  return `${it.what}\n\u00a7When\n${it.sure ? "" : "Inference: "}${it.when}\n\u00a7Source\n${it.source}` + (it.go ? `\n\u00a7Click\nClick to open the tab that shows this work.` : "");
}

/** The date an item next needs attention: its close if it has started, else its start. */
function keyDate(it: CalItem, now: number): number {
  const from = Date.parse(it.from), close = Date.parse(it.to ?? it.from), last = Date.parse(it.tail ?? it.to ?? it.from);
  if (from > now || now > last) return from; // not started (or over)
  return close >= now ? close : last; // open: the keyholder's close, then the coordinator's
}

/**
 * One year of the data flow as a timeline: a lane per part of the diagram,
 * a bar for a window and a diamond for a single date. Solid = from a published
 * schedule; dashed = inferred. Data lives in data/calendar.ts.
 */
export default function YearCalendar() {
  const now = Date.now();
  const months = Array.from({ length: 12 }, (_, i) => Date.UTC(2026, 7 + i, 1));
  let y = TOP;
  const laneTop: Record<string, number> = {};
  for (const l of CAL_LANES) {
    laneTop[l.id] = y;
    y += l.rows * ROW + PAD * 2;
  }
  const H = y + 18;
  const inYear = now >= t0 && now < t1;
  const open = (it: CalItem) => !!it.to && Date.parse(it.from) <= now && now <= Date.parse(it.tail ?? it.to);
  const next = CAL_ITEMS
    .filter((it) => it.lane !== "ods" && (it.to ? Date.parse(it.tail ?? it.to) >= now : Date.parse(it.from) >= now) && !(it.to && Date.parse(it.to) - Date.parse(it.from) > 100 * DAY && it.lane === "banner"))
    .map((it) => ({ it, at: keyDate(it, now) }))
    .sort((a, b) => a.at - b.at)
    .slice(0, 5);
  const laneOf = Object.fromEntries(CAL_LANES.map((l) => [l.id, l]));

  return (
    <>
      <div className="table-scroll">
        <svg className="cal-svg" viewBox={`0 0 ${W} ${H}`} role="group" aria-label="The reporting year, August 2026 to July 2027, one lane for each part of the data flow">
          {months.map((m, i) => (
            <g key={m}>
              {i % 2 === 0 && <rect className="cal-band" x={x(m)} y={TOP - 6} width={x(months[i + 1] ?? t1) - x(m)} height={H - TOP - 8} />}
              <text className="cal-month" x={(x(m) + x(months[i + 1] ?? t1)) / 2} y={14}>{new Date(m).toLocaleDateString("en-US", { month: "short", timeZone: "UTC" })}{i === 0 || new Date(m).getUTCMonth() === 0 ? ` ${new Date(m).getUTCFullYear()}` : ""}</text>
            </g>
          ))}
          {CAL_LANES.map((l) => (
            <g key={l.id}>
              <line className="cal-rule" x1={0} x2={W} y1={laneTop[l.id]} y2={laneTop[l.id]} />
              <text className="cal-lane" x={4} y={laneTop[l.id] + PAD + 13}>{l.title}</text>
              <text className="cal-lane-sub" x={4} y={laneTop[l.id] + PAD + 28}>{l.sub}</text>
            </g>
          ))}
          {CAL_ITEMS.map((it, i) => {
            const top = laneTop[it.lane] + PAD + it.row * ROW + 3;
            const kind = laneOf[it.lane].kind;
            const cls = `cal-item ${kind}` + (it.sure ? "" : " inferred") + (it.go ? " link" : "") + (open(it) ? " open" : "");
            const common = {
              className: cls,
              "data-tip": tip(it),
              "data-tip-go": it.go,
              tabIndex: 0,
              role: it.go ? "link" : "img",
              "aria-label": `${laneOf[it.lane].title}: ${it.label || it.what} ${it.when}`,
              onClick: it.go ? () => { window.location.hash = it.go!; } : undefined,
              onKeyDown: it.go ? (e: React.KeyboardEvent) => { if (e.key === "Enter") window.location.hash = it.go!; } : undefined,
            };
            if (it.to) {
              const x1 = x(it.from), x2 = x(it.to), w = Math.max(6, x2 - x1);
              const fits = w > it.label.length * 6 + 12;
              return (
                <g key={i} {...common}>
                  {it.tail && <rect className="cal-tail" x={x2 - 4} y={top} width={x(it.tail) - x2 + 4} height={ROW - 6} rx={4} />}
                  <rect className="cal-bar" x={x1} y={top} width={w} height={ROW - 6} rx={4} />
                  {it.label && <text className="cal-text" x={fits ? x1 + 7 : x(it.tail ?? it.to) + 5} y={top + 14}>{it.label}</text>}
                </g>
              );
            }
            const cx = x(it.from), cy = top + (ROW - 6) / 2;
            return (
              <g key={i} {...common}>
                <rect className="cal-hit" x={cx - 9} y={top - 2} width={it.label.length * 6.4 + 26} height={ROW - 2} />
                <path className="cal-bar" d={`M${cx} ${cy - 7} L${cx + 7} ${cy} L${cx} ${cy + 7} L${cx - 7} ${cy} Z`} />
                <text className="cal-text" x={cx + 11} y={top + 14}>{it.label}</text>
              </g>
            );
          })}
          {inYear && (
            <g className="cal-today">
              <line x1={x(now)} x2={x(now)} y1={TOP - 6} y2={H} />
              <text x={x(now) + 5} y={H - 4}>Today</text>
            </g>
          )}
        </svg>
      </div>
      <div className="flow-legend">
        <span className="cal-key" aria-hidden="true" /><span>From a published schedule</span>
        <span className="cal-key inferred" aria-hidden="true" /><span>Inferred, to confirm</span>
        <span className="cal-key tail" aria-hidden="true" /><span>Coordinator's window after the keyholder's lock</span>
        <span className="cal-key diamond" aria-hidden="true">◆</span><span>A single date</span>
      </div>
      {next.length > 0 && (
        <p className="card-note">
          <b>Coming next:</b>{" "}
          {next.map(({ it, at }, i) => (
            <span key={i}>{i > 0 && " · "}{laneOf[it.lane].title}: {it.label} ({open(it) ? "open until " : it.sure ? "" : "about "}{fmt(at)})</span>
          ))}
        </p>
      )}
    </>
  );
}
