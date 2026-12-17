import { useEffect, useState } from "react";
import { CopyButton, Loading, LoadError } from "../components/Panels";
import { useData } from "../hooks/useData";
import type { SqlCatalog } from "../types/data";
import { DB_HINTS, SQL_HINTS, SQL_PRESETS } from "../data/hints";
import { RowsTable, WithDatabase } from "../components/Database";
import { resetDatabase, runQuery, type QueryResult, type SqlDatabase } from "../lib/db";
import { fmtInt } from "../lib/format";

const SHOWN = 500;

/** The starter query named in the address: a table (#/view/sql?table=...) or a whole query (#/view/sql?q=...). */
function starterFor(table?: string, q?: string): string | undefined {
  // A whole query handed over by the Object Model tab. Read-only statements only.
  if (q && /^\s*(select|with)\b/i.test(q)) return q;
  // Only plain table and view names: the value comes from the URL.
  return table && /^[A-Za-z0-9_]+$/.test(table) ? `SELECT *\nFROM ${table}\nLIMIT 100;` : undefined;
}

/** A query box over the in-memory database: presets, free SQL, a result grid. */
function QueryBox({ db, start, nav }: { db: SqlDatabase; start?: string; nav?: number }) {
  const [sql, setSql] = useState(start ?? SQL_PRESETS[0].sql);
  const [out, setOut] = useState<{ result?: QueryResult; error?: string } | null>(null);
  const run = (text: string) => {
    try {
      setOut({ result: runQuery(db, text) });
    } catch (e) {
      setOut({ error: e instanceof Error ? e.message : String(e) });
    }
  };
  // Arriving with a query named in the address: put it in the box and run it,
  // each time the link is followed.
  useEffect(() => {
    if (start) {
      setSql(start);
      run(start);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [start, nav]);
  const r = out?.result;
  return (
    <>
      <div className="btn-row db-presets" data-tip={DB_HINTS.presets}>
        {SQL_PRESETS.map((p) => (
          <button key={p.label} type="button" className="copy-btn" data-tip={p.tip} onClick={() => { setSql(p.sql); run(p.sql); }}>{p.label}</button>
        ))}
      </div>
      <textarea
        className="db-sql"
        value={sql}
        spellCheck={false}
        rows={Math.min(16, Math.max(5, sql.split("\n").length + 1))}
        aria-label="SQL query"
        onChange={(e) => setSql(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); run(sql); } }}
      />
      <div className="db-tools">
        <span className="btn-row">
          <button type="button" className="btn btn-zoom" data-tip={DB_HINTS.run} onClick={() => run(sql)}>Run query</button>
          <button type="button" className="copy-btn" data-tip={DB_HINTS.reset} onClick={() => { resetDatabase(); setOut(null); }}>Reset database</button>
        </span>
        {r && (
          <span className="db-count">
            {r.columns.length === 0 ? "Done, no rows returned" : `${fmtInt(r.rows.length)} row${r.rows.length === 1 ? "" : "s"}${r.rows.length > SHOWN ? `, first ${SHOWN} shown` : ""}`} · {r.ms < 10 ? r.ms.toFixed(1) : Math.round(r.ms)} ms
          </span>
        )}
      </div>
      {out?.error && <div className="db-error">{out.error}</div>}
      {r && <RowsTable columns={r.columns} rows={r.rows.slice(0, SHOWN)} />}
    </>
  );
}

const BLURB: Record<string, string> = {
  "001_schema.sql": "The ODS-shaped tables, with the ODS view each one stands in for.",
  "010_derive.sql": "ETL derivations: the IPEDS race/ethnicity rollup, cumulative GPA from hours and points, distance-education flags from registrations.",
  "020_ipeds_e12_views.sql": "The 12-Month Enrollment survey as views: unduplicate, then aggregate into Parts A–E.",
  "030_hei_views.sql": "HEI SN and SE field values per student per term, with the documented column layout in the header comment.",
};

export default function SqlView({ file: fileParam, table, q, nav }: { file?: string; table?: string; q?: string; nav?: number }) {
  const { data, error, loading } = useData<SqlCatalog>("sql.json");
  const [sel, setSel] = useState<string>(fileParam ?? "020_ipeds_e12_views.sql");
  // A deep link (#/view/sql?file=010_derive.sql) or a Data Flow box selects its script.
  useEffect(() => {
    if (fileParam) setSel(fileParam);
  }, [fileParam, nav]);
  if (loading) return <Loading what="the SQL" />;
  if (error || !data) return <LoadError what="sql.json" error={error ?? "empty"} />;
  const file = data.files.find((f) => f.name === sel) ?? data.files[0];
  return (
    <div className="page dict">
      <aside className="dict-nav">
        <h2 data-tip={SQL_HINTS.scripts}>Scripts</h2>
        {data.files.map((f) => <button key={f.name} type="button" className={"dict-item" + (f.name === file.name ? " active" : "")} data-tip={BLURB[f.name]} onClick={() => setSel(f.name)}><span className="mono">{f.name}</span></button>)}
        <p className="fineprint">Numbered, rerunnable, run in order by <code>tools/build-data.py</code>. SQLite dialect; the window functions and CTEs are the same on Oracle and SQL Server.</p>
      </aside>
      <div className="dict-col">
        <section className="card dict-main">
          <h2 data-tip={DB_HINTS.runCard}>Run a query</h2>
          <WithDatabase what="Running queries">
            {(db, version) => <QueryBox key={version} db={db} start={starterFor(table, q)} nav={nav} />}
          </WithDatabase>
        </section>
        <section className="card dict-main">
          <div className="card-head"><h2 className="mono">{file.name}</h2><CopyButton text={file.text} label="Copy SQL" /></div>
          <p className="card-note">{BLURB[file.name] ?? ""}</p>
          <pre className="filebox sql">{file.text}</pre>
        </section>
      </div>
    </div>
  );
}
