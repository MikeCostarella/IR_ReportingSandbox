import { useEffect, useMemo, useState } from "react";
import { Loading, LoadError } from "../components/Panels";
import { useData } from "../hooks/useData";
import { fmtInt } from "../lib/format";
import type { Check, Dashboard, Validation } from "../types/data";
import { CHECK_HINTS } from "../data/hints";

export function useValidationCsv(): { header: string[]; rows: (string | number)[][] } | null {
  const { data } = useData<Validation>("validation.json");
  return useMemo(() => {
    if (!data) return null;
    return {
      header: ["Check", "Scope", "Severity", "Status", "Rows flagged", "Title", "Rule"],
      rows: data.checks.map((c) => [c.id, c.scope, c.severity, c.status, c.count, c.title, c.rule]),
    };
  }, [data]);
}

const SCOPE_LABEL = { ods: "ODS", ipeds: "IPEDS E12", hei: "Ohio HEI" } as const;

/** Result filter. The ids double as the ?show= value in #/view/validation?show=errors. */
type Show = "all" | "errors" | "warnings" | "passed";
const SHOW_STATUS: Record<Exclude<Show, "all">, Check["status"]> = { errors: "fail", warnings: "warn", passed: "pass" };
const asShow = (v: string | undefined): Show => (v === "errors" || v === "warnings" || v === "passed" ? v : "all");

function Status({ c }: { c: Check }) {
  const cls = c.status === "pass" ? "ok" : c.status === "warn" ? "warn" : "fail";
  const text = c.status === "pass" ? "Pass" : c.status === "warn" ? `Warning · ${c.count}` : `Error · ${c.count}`;
  return <span className={`status ${cls}`} data-tip={CHECK_HINTS.status[c.status === "pass" ? "pass" : c.status === "warn" ? "warn" : "fail"]}>{text}</span>;
}

export default function ValidationView({ show: showParam, nav }: { show?: string; nav?: number }) {
  const { data, error, loading } = useData<Validation>("validation.json");
  const dash = useData<Dashboard>("dashboard.json").data;
  const [scope, setScope] = useState<"all" | "ods" | "ipeds" | "hei">("all");
  const [open, setOpen] = useState<string | null>(null);
  const [show, setShow] = useState<Show>(() => asShow(showParam));
  // Arriving by a header link, a tab or a deep link (re)applies that link's
  // result filter and clears the scope, so the count shown matches the link.
  useEffect(() => {
    setShow(asShow(showParam));
    setScope("all");
  }, [showParam, nav]);
  if (loading) return <Loading what="the edit checks" />;
  if (error || !data) return <LoadError what="validation.json" error={error ?? "empty"} />;

  const checks = data.checks.filter((c) => (scope === "all" || c.scope === scope) && (show === "all" || c.status === SHOW_STATUS[show]));
  const countOf = (k: Show) => (k === "all" ? data.checks.length : data.checks.filter((c) => c.status === SHOW_STATUS[k]).length);
  const SHOW_LABEL: Record<Show, string> = { all: "All results", errors: "Failing", warnings: "Warnings", passed: "Passing" };
  const s = data.summary;

  return (
    <div className="page">
      <section className="tiles">
        <div className="tile" data-tip={CHECK_HINTS.tiles.checks}><div className="tile-label">Checks</div><div className="tile-value">{s.checks}</div><div className="tile-sub">{s.passed} clean · {s.errors} with errors · {s.warnings} with warnings</div></div>
        <div className="tile" data-tip={CHECK_HINTS.tiles.rows}><div className="tile-label">Rows flagged</div><div className="tile-value">{fmtInt(s.rowsFlagged)}</div><div className="tile-sub">across {dash ? fmtInt(dash.tableCounts.GOVERNMENT_STUDENT) : "…"} student-terms</div></div>
        <div className="tile" data-tip={CHECK_HINTS.tiles.planted}><div className="tile-label">Planted defects caught</div><div className="tile-value">{s.plantedCaught} / {s.plantedDefects}</div><div className="tile-sub">deliberate errors seeded into the synthetic data</div></div>
        <div className="tile" data-tip={CHECK_HINTS.tiles.scope}><div className="tile-label">Scope</div><div className="tile-value small">E12 {data.e12Window.replace(" to ", " – ")}</div><div className="tile-sub">HEI term {data.heiTerm}</div></div>
      </section>

      <div className="seg tabs-inline" role="tablist" aria-label="Scope">
        {(["all", "ods", "ipeds", "hei"] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={scope === k} className={scope === k ? "active" : ""} data-tip={CHECK_HINTS.scopes[k]} onClick={() => setScope(k)}>
            {k === "all" ? "All" : SCOPE_LABEL[k]}
          </button>
        ))}
      </div>
      <div className="seg tabs-inline seg-next" role="tablist" aria-label="Result">
        {(["all", "errors", "warnings", "passed"] as const).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={show === k} className={show === k ? "active" : ""} data-tip={CHECK_HINTS.results[k]} onClick={() => setShow(k)}>
            {SHOW_LABEL[k]} · {countOf(k)}
          </button>
        ))}
      </div>

      <section className="card wide">
        <h2 data-tip={CHECK_HINTS.cards.edits}>Pre-submission edits</h2>
        <p className="card-note">Each rule is written the way IPEDS and HEI report theirs: what must be true, how many rows break it, and a sample. Errors stop a submission; warnings need an explanation. Click a row for the sample.</p>
        <div className="table-scroll">
          <table className="site-table county-table checks">
            <thead><tr><th data-tip={CHECK_HINTS.columns.id}><span>ID</span></th><th data-tip={CHECK_HINTS.columns.scope}><span>Scope</span></th><th data-tip={CHECK_HINTS.columns.check}><span>Check</span></th><th data-tip={CHECK_HINTS.columns.result}><span>Result</span></th></tr></thead>
            <tbody>
              {checks.length === 0 && <tr><td colSpan={4} className="card-note">No checks match this filter.</td></tr>}
              {checks.map((c) => (
                <>
                  <tr key={c.id} className={"check-row" + (open === c.id ? " is-open" : "")} onClick={() => setOpen(open === c.id ? null : c.id)}>
                    <td className="mono">{c.id}</td><td>{SCOPE_LABEL[c.scope]}</td>
                    <td className="t-name"><div>{c.title}</div><div className="rule">{c.rule}</div></td>
                    <td><Status c={c} /></td>
                  </tr>
                  {open === c.id && (
                    <tr key={c.id + "-d"} className="check-detail"><td colSpan={4}>
                      {Object.keys(c.measured).length > 0 && (
                        <div className="kv-grid">{Object.entries(c.measured).map(([k, v]) => <div key={k} className="kv"><span className="kv-label">{k}</span><span className="kv-val mono">{String(v)}</span></div>)}</div>
                      )}
                      {c.sample.length > 0 ? (
                        <table className="site-table county-table small"><thead><tr>{Object.keys(c.sample[0]).map((k) => <th key={k}><span>{k}</span></th>)}</tr></thead>
                          <tbody>{c.sample.map((row, i) => <tr key={i}>{Object.values(row).map((v, j) => <td key={j} className="mono">{v == null ? "" : String(v)}</td>)}</tr>)}</tbody></table>
                      ) : <div className="card-note">No rows flagged.</div>}
                      {c.count > c.sample.length && <div className="card-note">Showing {c.sample.length} of {fmtInt(c.count)}.</div>}
                    </td></tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card wide">
        <h2 data-tip={CHECK_HINTS.cards.planted}>Planted defects</h2>
        <p className="card-note">Seven errors were deliberately written into the synthetic data so the edits have something real to find. A check that catches its planted defect, and nothing else, is doing its job.</p>
        <div className="table-scroll">
          <table className="site-table county-table small">
            <thead><tr><th data-tip={CHECK_HINTS.columns.defectNo}><span>#</span></th><th data-tip={CHECK_HINTS.columns.person}><span>Person</span></th><th data-tip={CHECK_HINTS.columns.defect}><span>Defect</span></th><th data-tip={CHECK_HINTS.columns.expected}><span>Expected catch</span></th><th data-tip={CHECK_HINTS.columns.caught}><span>Caught</span></th></tr></thead>
            <tbody>{data.plantedDefects.map((d) => (
              <tr key={d.DEFECT_ID}><td className="mono">{d.DEFECT_ID}</td><td className="mono">{d.PERSON_UID}</td><td>{d.DESCRIPTION}</td><td>{d.EXPECTED_CATCH}</td><td><span className={"status " + (d.caught ? "ok" : "fail")}>{d.caught ? "Yes" : "Missed"}</span></td></tr>
            ))}</tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
