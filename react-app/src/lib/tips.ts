import { fmtInt, fmtPct } from "./format";

/**
 * Give each bar its hover text: the count, its share of the chart's total
 * (when the bars add up to a whole), and a definition from data/hints.ts.
 */
export function tipBars<T extends { label: string; value: number }>(
  bars: T[],
  defs: Record<string, string>,
  unit = "students",
  share = true,
): (T & { hint: string })[] {
  const total = bars.reduce((a, b) => a + b.value, 0);
  return bars.map((b) => {
    const pct = share && total ? `, ${fmtPct(b.value, total)} of the total` : "";
    const def = defs[b.label] ? ` ${defs[b.label]}` : "";
    return { ...b, hint: `${b.label}: ${fmtInt(b.value)} ${unit}${pct}.${def}` };
  });
}
