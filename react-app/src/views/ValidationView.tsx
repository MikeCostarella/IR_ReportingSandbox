import { useEffect, useMemo, useState } from "react";
import { CopyButton, Dialog, Loading, LoadError } from "../components/Panels";
import { FieldsTable } from "../components/Database";
import type { AppView } from "../components/MainMenu";
import { loadDatabase, runQuery, useDatabase, type Cell } from "../lib/db";
import { useData } from "../hooks/useData";
import { fmtInt, TERM_LABEL } from "../lib/format";
import type { Check, Dashboard, Validation } from "../types/data";
import { CHECK_GUIDE, CHECK_HINTS, DEFECT_CHECK, checkTip } from "../data/hints";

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

/** What the investigation dialog is looking at: a row an edit check flagged, or a planted defect. */
interface Subject { eyebrow: string; title: string; rule: string; record: Record<string, unknown>; checkId?: string }

/** What a check means and how to deal with a failure, written out (the hover text, made visible). */
function Guide({ id }: { id?: string }) {
  const g = id ? CHECK_GUIDE[id] : undefined;
  if (!g) return null;
  return (
    <div className="check-guide" data-tip={CHECK_HINTS.columns.guide}>
      <p><strong>What it means.</strong> {g.means}</p>
      <p><strong>How to deal with it.</strong> {g.handle}</p>
    </div>
  );
}

const toCell = (v: unknown): Cell => (v == null ? null : typeof v === "number" || typeof v === "string" ? v : String(v));

/** Where to look next, by what the flagged row identifies. */
const PERSON_TABLES: [string, string][] = [
  ["GOVERNMENT_STUDENT", "Term records"], ["PERSON_DETAIL", "Person"], ["STUDENT_COURSE", "Registrations"],
  ["v_e12_student", "IPEDS survey row"], ["v_hei_sn", "HEI SN record"],
];
const TERM_TABLES: [string, string][] = [["CENSUS_SNAPSHOT", "Census snapshot"], ["ACADEMIC_PERIOD", "Term"]];

/**
 * A check reports the survey's or the file's name for a field; this is the
 * ODS column it was built from, so the right line can be highlighted in the
 * whole record.
 */
const SOURCE_COLUMN: Record<string, string> = {
  RACE_ETHNICITY: "PRIM_ETHNICITY_CATEGORY",
  STUDENT_RANK: "STUDENT_CLASSIFICATION",
  ADMISSION_AREA: "HEI_ADMISSION_AREA",
  CUM_GPA_CREDIT_HOURS_H: "TOTAL_GPA_CREDITS",
  CUM_GPA_QUALITY_POINTS_H: "TOTAL_QUALITY_POINTS",
  STUDENT_IDENTIFIER: "ID",
  STUDENT_ID: "ID",
};

/**
 * Investigate one flagged row: what the check saw, copy buttons for the ids,
 * the student's whole record with the offending fields highlighted, and
 * links that open the Data Dictionary already filtered to this id.
 */
function Investigate({ subject, defects, onClose, onGo }: {
  subject: Subject; defects: Validation["plantedDefects"]; onClose: () => void; onGo: (v: AppView, query?: string) => void;
}) {
  const dbState = useDatabase();
  const columns = Object.keys(subject.record);
  const row = columns.map((k) => toCell(subject.record[k]));
  const uid = subject.record.PERSON_UID == null ? null : Number(subject.record.PERSON_UID);
  const period = typeof subject.record.ACADEMIC_PERIOD === "string" ? subject.record.ACADEMIC_PERIOD : null;
  const id = uid != null ? String(uid) : period;
  const tables = uid != null ? PERSON_TABLES : period ? TERM_TABLES : [];
  const planted = uid == null ? [] : defects.filter((d) => d.PERSON_UID === uid);
  const flagged = columns.filter((c) => c !== "PERSON_UID" && c !== "ACADEMIC_PERIOD").map((c) => SOURCE_COLUMN[c] ?? c);
  const db = dbState.status === "ready" ? dbState.db : null;

  // The whole record behind the flagged row: the student's term row (the term the check
  // named, otherwise the latest) and the person row.
  const full = useMemo(() => {
    if (!db || uid == null) return null;
    try {
      const term = period
        ? runQuery(db, "SELECT * FROM GOVERNMENT_STUDENT WHERE PERSON_UID = ? AND ACADEMIC_PERIOD = ?", [uid, period])
        : runQuery(db, "SELECT * FROM GOVERNMENT_STUDENT WHERE PERSON_UID = ? ORDER BY ACADEMIC_PERIOD DESC LIMIT 1", [uid]);
      const person = runQuery(db, "SELECT * FROM PERSON_DETAIL WHERE PERSON_UID = ?", [uid]);
      return { term, person };
    } catch {
      return null;
    }
  }, [db, uid, period]);
  const termRow = full?.term.rows[0];
  const termAt = full ? full.term.columns.indexOf("ACADEMIC_PERIOD") : -1;
  const termName = termRow && termAt >= 0 ? TERM_LABEL[String(termRow[termAt])] ?? String(termRow[termAt]) : "";

  const open = (table: string) => {
    loadDatabase();
    onClose();
    onGo("dictionary", `object=${table}&filter=${encodeURIComponent(id ?? "")}`);
  };

  return (
    <Dialog open onClose={onClose} title={subject.title} eyebrow={subject.eyebrow}>
      <p className="card-note db-rule">{subject.rule}</p>
      <Guide id={subject.checkId} />
      {planted.map((d) => (
        <div key={d.DEFECT_ID} className="note" data-tip={CHECK_HINTS.investigate.planted}>Planted defect {d.DEFECT_ID}: {d.DESCRIPTION}.</div>
      ))}

      <h3 data-tip={CHECK_HINTS.investigate.flagged}>What the check saw</h3>
      <FieldsTable columns={columns} row={row} />

      {id && (
        <>
          <h3 data-tip={CHECK_HINTS.investigate.lookup}>Look it up</h3>
          <div className="btn-row">
            <CopyButton text={id} label={`Copy ${uid != null ? "PERSON_UID" : "ACADEMIC_PERIOD"} ${id}`} />
            {tables.map(([table, label]) => (
              <button key={table} type="button" className="copy-btn" data-tip={`Open ${table} in the Data Dictionary, filtered to ${id}.`} onClick={() => open(table)}>{label} ›</button>
            ))}
          </div>
        </>
      )}

      {uid != null && (
        <>
          <h3 data-tip={CHECK_HINTS.investigate.record}>The whole record</h3>
          {!db && (
            <div className="btn-row">
              <button type="button" className="btn btn-zoom" onClick={loadDatabase}>{dbState.status === "loading" ? "Loading the database…" : "Load the database to see it here"}</button>
            </div>
          )}
          {db && !termRow && <p className="card-note">No term record found for this person.</p>}
          {full && termRow && (
            <>
              <div className="eyebrow db-sub">GOVERNMENT_STUDENT · {termName}</div>
              <FieldsTable columns={full.term.columns} row={termRow} flag={flagged} />
            </>
          )}
          {full && full.person.rows[0] && (
            <>
              <div className="eyebrow db-sub">PERSON_DETAIL</div>
              <FieldsTable columns={full.person.columns} row={full.person.rows[0]} flag={flagged} />
            </>
          )}
        </>
      )}
    </Dialog>
  );
}

export default function ValidationView({ show: showParam, nav, onGo }: { show?: string; nav?: number; onGo: (v: AppView, query?: string) => void }) {
  const { data, error, loading } = useData<Validation>("validation.json");
  const dash = useData<Dashboard>("dashboard.json").data;
  const [scope, setScope] = useState<"all" | "ods" | "ipeds" | "hei">("all");
  const [open, setOpen] = useState<string | null>(null);
  const [subject, setSubject] = useState<Subject | null>(null);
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
        <p className="card-note">Each rule is written the way IPEDS and HEI report theirs: what must be true, how many rows break it, and a sample. Errors stop a submission; warnings need an explanation. Hover a rule for what it means and how to deal with a failure. Click a row for the sample, then click a sample row to investigate it.</p>
        <div className="table-scroll">
          <table className="site-table county-table checks">
            <thead><tr><th data-tip={CHECK_HINTS.columns.id}><span>ID</span></th><th data-tip={CHECK_HINTS.columns.scope}><span>Scope</span></th><th data-tip={CHECK_HINTS.columns.check}><span>Check</span></th><th data-tip={CHECK_HINTS.columns.result}><span>Result</span></th></tr></thead>
            <tbody>
              {checks.length === 0 && <tr><td colSpan={4} className="card-note">No checks match this filter.</td></tr>}
              {checks.map((c) => (
                <>
                  <tr key={c.id} className={"check-row" + (open === c.id ? " is-open" : "")} data-tip={checkTip(c.id)} data-tip-at="pointer" onClick={() => setOpen(open === c.id ? null : c.id)}>
                    <td className="mono">{c.id}</td><td>{SCOPE_LABEL[c.scope]}</td>
                    <td className="t-name"><div>{c.title}</div><div className="rule">{c.rule}</div></td>
                    <td><Status c={c} /></td>
                  </tr>
                  {open === c.id && (
                    <tr key={c.id + "-d"} className="check-detail"><td colSpan={4}>
                      <Guide id={c.id} />
                      {Object.keys(c.measured).length > 0 && (
                        <div className="kv-grid">{Object.entries(c.measured).map(([k, v]) => <div key={k} className="kv"><span className="kv-label">{k}</span><span className="kv-val mono">{String(v)}</span></div>)}</div>
                      )}
                      {c.sample.length > 0 ? (
                        <table className="site-table county-table small"><thead><tr>{Object.keys(c.sample[0]).map((k) => <th key={k}><span>{k}</span></th>)}</tr></thead>
                          <tbody>{c.sample.map((row, i) => {
                            const look = () => setSubject({ eyebrow: `${c.id} · ${SCOPE_LABEL[c.scope]} · ${c.severity}`, title: c.title, rule: c.rule, record: row, checkId: c.id });
                            return (
                              <tr key={i} className="db-row-link" tabIndex={0} data-tip={CHECK_HINTS.investigate.row} onClick={look} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); look(); } }}>
                                {Object.values(row).map((v, j) => <td key={j} className="mono">{v == null ? "" : String(v)}</td>)}
                              </tr>
                            );
                          })}</tbody></table>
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
              <tr key={d.DEFECT_ID} className="db-row-link" tabIndex={0} data-tip={CHECK_HINTS.investigate.row}
                onClick={() => setSubject({ eyebrow: `Planted defect ${d.DEFECT_ID} · ${d.KIND}`, title: d.DESCRIPTION, rule: `Expected catch: ${d.EXPECTED_CATCH}.`, record: { PERSON_UID: d.PERSON_UID, ACADEMIC_PERIOD: d.ACADEMIC_PERIOD }, checkId: DEFECT_CHECK[d.KIND] })}
                onKeyDown={(e) => { if (e.key === "Enter") setSubject({ eyebrow: `Planted defect ${d.DEFECT_ID} · ${d.KIND}`, title: d.DESCRIPTION, rule: `Expected catch: ${d.EXPECTED_CATCH}.`, record: { PERSON_UID: d.PERSON_UID, ACADEMIC_PERIOD: d.ACADEMIC_PERIOD }, checkId: DEFECT_CHECK[d.KIND] }); }}
              ><td className="mono">{d.DEFECT_ID}</td><td className="mono">{d.PERSON_UID}</td><td>{d.DESCRIPTION}</td><td>{d.EXPECTED_CATCH}</td><td><span className={"status " + (d.caught ? "ok" : "fail")}>{d.caught ? "Yes" : "Missed"}</span></td></tr>
            ))}</tbody>
          </table>
        </div>
      </section>
      {subject && <Investigate subject={subject} defects={data.plantedDefects} onClose={() => setSubject(null)} onGo={onGo} />}
    </div>
  );
}
