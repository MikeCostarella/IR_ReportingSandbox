import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Dialog, Loading, LoadError } from "../components/Panels";
import { useData } from "../hooks/useData";
import { fmtInt } from "../lib/format";
import type { Dictionary } from "../types/data";
import { DB_HINTS, DICT_HINTS } from "../data/hints";
import { FieldsTable, RowsTable, WithDatabase } from "../components/Database";
import { runQuery, useDatabase, type Cell, type SqlDatabase } from "../lib/db";

/** Rows per page: as many as fit the window, between these bounds. */
const PAGE_MAX = 25;
const PAGE_MIN = 5;
const ident = (name: string) => `"${name.replace(/"/g, '""')}"`;

/**
 * One record, every field top to bottom: the column, its stored value, and
 * what a coded value means. Previous / Next step through the page of rows;
 * a record with a PERSON_UID can filter the grid down to that person.
 */
function RowDetail({ name, columns, row, position, onClose, onStep, onFind }: {
  name: string; columns: string[]; row: Cell[]; position: string;
  onClose: () => void; onStep: (by: number) => void; onFind?: (text: string) => void;
}) {
  const uidAt = columns.indexOf("PERSON_UID");
  const uid = uidAt >= 0 ? row[uidAt] : null;
  return (
    <Dialog open onClose={onClose} title={name} eyebrow={`Row ${position}`}>
      <div className="btn-row db-detail-foot">
        <button type="button" className="copy-btn" onClick={() => onStep(-1)}>‹ Previous row</button>
        <button type="button" className="copy-btn" onClick={() => onStep(1)}>Next row ›</button>
        {onFind && uid != null && (
          <button type="button" className="copy-btn" data-tip={DB_HINTS.findPerson} onClick={() => { onFind(String(uid)); onClose(); }}>Show rows containing {String(uid)}</button>
        )}
      </div>
      <FieldsTable columns={columns} row={row} />
    </Dialog>
  );
}

/**
 * The rows of one table or view, a page at a time, with a contains-anywhere
 * filter. The page size follows the window: the grid is measured after it is
 * drawn and holds as many rows as fit above the footer, so the whole grid and
 * its horizontal scrollbar can be seen without scrolling the page.
 */
function BrowseRows({ db, name, columns, find, nav }: { db: SqlDatabase; name: string; columns: string[]; find?: string; nav?: number }) {
  const [page, setPage] = useState(0);
  const [draft, setDraft] = useState(find ?? "");
  const [filter, setFilter] = useState(find ?? "");
  // A link that names a filter (#/view/dictionary?object=X&filter=102954) applies it, each time it is followed.
  useEffect(() => {
    if (find == null) return;
    setDraft(find);
    setFilter(find);
    setPage(0);
  }, [find, nav]);
  const [PAGE, setPageSize] = useState(PAGE_MAX);
  const [open, setOpen] = useState<number | null>(null);
  const grid = useRef<HTMLDivElement>(null);
  // The text filter applies by itself a moment after typing stops, so what is
  // in the box is always what the grid shows. Enter applies it at once.
  useEffect(() => {
    const text = draft.trim();
    if (text === filter) return;
    const t = window.setTimeout(() => {
      setOpen(null);
      setPage(0);
      setFilter(text);
    }, 300);
    return () => window.clearTimeout(t);
  }, [draft, filter]);
  // Tables that carry ACADEMIC_PERIOD get a Term dropdown, filled from the ACADEMIC_PERIOD table.
  const hasTerm = columns.includes("ACADEMIC_PERIOD");
  const [term, setTerm] = useState("");
  const terms = useMemo(() => {
    if (!hasTerm) return [];
    try {
      return runQuery(db, "SELECT ACADEMIC_PERIOD, ACADEMIC_PERIOD_DESC FROM ACADEMIC_PERIOD ORDER BY START_DATE").rows.map((r) => [String(r[0]), String(r[1])]);
    } catch {
      return [];
    }
  }, [db, hasTerm]);
  const filtered = filter !== "" || term !== "";
  const result = useMemo(() => {
    try {
      // Every word must match (AND). A word is either text found in any column,
      // or COLUMN=value for an exact match on one column.
      const clauses: string[] = [];
      const params: Cell[] = [];
      for (const word of filter.split(/\s+/).filter(Boolean)) {
        const eq = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(word);
        const col = eq && columns.find((c) => c.toLowerCase() === eq[1].toLowerCase());
        if (eq && col) {
          clauses.push(`CAST(${ident(col)} AS TEXT) = ?`);
          params.push(eq[2]);
        } else {
          clauses.push(`(${columns.map((c) => `CAST(${ident(c)} AS TEXT) LIKE ?`).join(" OR ")})`);
          for (let i = 0; i < columns.length; i++) params.push(`%${word}%`);
        }
      }
      if (term) {
        clauses.push(`"ACADEMIC_PERIOD" = ?`);
        params.push(term);
      }
      const where = clauses.length ? ` WHERE ${clauses.join(" AND ")}` : "";
      const total = Number(runQuery(db, `SELECT COUNT(*) FROM ${ident(name)}${where}`, params).rows[0]?.[0] ?? 0);
      const rows = runQuery(db, `SELECT * FROM ${ident(name)}${where} LIMIT ${PAGE} OFFSET ${page * PAGE}`, params);
      return { total, rows, error: null as string | null };
    } catch (e) {
      return { total: 0, rows: null, error: e instanceof Error ? e.message : String(e) };
    }
  }, [db, name, columns, filter, term, page, PAGE]);
  const pages = Math.max(1, Math.ceil(result.total / PAGE));

  useLayoutEffect(() => {
    const fit = () => {
      const el = grid.current;
      const body = el?.closest(".body");
      const head = el?.querySelector("thead");
      const row = el?.querySelector("tbody tr");
      if (!el || !body || !head || !row) return;
      const rowH = row.getBoundingClientRect().height;
      if (!rowH) return;
      // Where the grid starts inside the scrolling page area, whatever the scroll position.
      const top = el.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop;
      // Leave room for the header row, the horizontal scrollbar and a margin.
      const room = body.clientHeight - top - head.getBoundingClientRect().height - 18 - 20;
      const next = Math.max(PAGE_MIN, Math.min(PAGE_MAX, Math.floor(room / rowH)));
      if (next !== PAGE) {
        setPage((p) => Math.floor((p * PAGE) / next));
        setPageSize(next);
      }
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [PAGE, result.rows?.columns.length]);
  return (
    <>
      <form className="db-tools" onSubmit={(e) => { e.preventDefault(); setPage(0); setFilter(draft.trim()); }}>
        <input type="search" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Filter: words in any column, or COLUMN=value" aria-label="Filter rows" data-tip={DB_HINTS.filter} />
        {hasTerm && terms.length > 0 && (
          <select value={term} aria-label="Term" data-tip={DB_HINTS.term} onChange={(e) => { setOpen(null); setPage(0); setTerm(e.target.value); }}>
            <option value="">All terms</option>
            {terms.map(([code, label]) => <option key={code} value={code}>{label} ({code})</option>)}
          </select>
        )}
        <span className="db-count">
          {result.total === 0 ? "0 rows" : `${fmtInt(page * PAGE + 1)}–${fmtInt(Math.min(result.total, (page + 1) * PAGE))} of ${fmtInt(result.total)}`}{filtered ? " matching" : ""}
        </span>
        <span className="btn-row">
          <button type="button" className="copy-btn" disabled={page === 0} onClick={() => { setOpen(null); setPage((p) => p - 1); }}>‹ Previous</button>
          <button type="button" className="copy-btn" disabled={page >= pages - 1} onClick={() => { setOpen(null); setPage((p) => p + 1); }}>Next ›</button>
        </span>
        {(filtered || draft !== "") && (
          <button type="button" className="copy-btn" data-tip={DB_HINTS.clear} onClick={() => { setOpen(null); setPage(0); setDraft(""); setFilter(""); setTerm(""); }}>Clear filters</button>
        )}
        <span className="db-count db-hint">Click a row to see every field.</span>
      </form>
      <div ref={grid} className="db-fit">
        {result.error ? <div className="db-error">{result.error}</div> : result.rows && <RowsTable columns={result.rows.columns} rows={result.rows.rows} onRowClick={setOpen} />}
      </div>
      {result.rows && open != null && result.rows.rows[open] && (
        <RowDetail
          name={name}
          columns={result.rows.columns}
          row={result.rows.rows[open]}
          position={`${fmtInt(page * PAGE + open + 1)} of ${fmtInt(result.total)}${filtered ? " matching" : ""}`}
          onClose={() => setOpen(null)}
          onStep={(by) => setOpen((i) => (i == null ? i : Math.max(0, Math.min(result.rows!.rows.length - 1, i + by))))}
          onFind={(text) => { setDraft(text); setFilter(text); setPage(0); }}
        />
      )}
    </>
  );
}

export function useDictionaryCsv(): { header: string[]; rows: (string | number)[][] } | null {
  const { data } = useData<Dictionary>("dictionary.json");
  return useMemo(() => {
    if (!data) return null;
    return {
      header: ["Object", "Kind", "Rows", "Column", "Type", "PK", "Not null"],
      rows: data.objects.flatMap((o) => o.columns.map((c) => [o.name, o.kind, o.rows, c.name, c.type, c.pk ? "Y" : "", c.notnull ? "Y" : ""])),
    };
  }, [data]);
}

export default function DictionaryView({ object, filter, nav }: { object?: string; filter?: string; nav?: number }) {
  const { data, error, loading } = useData<Dictionary>("dictionary.json");
  const [sel, setSel] = useState<string>(object ?? "GOVERNMENT_STUDENT");
  // Rows come first on the page, the column list after them. The column list
  // is open until the database is loaded, then closes so the page stays short.
  // Once the reader toggles it, their choice sticks.
  const dbReady = useDatabase().status === "ready";
  const [columnsChoice, setColumnsChoice] = useState<boolean | null>(null);
  const columnsOpen = columnsChoice ?? !dbReady;
  // A header link or deep link (#/view/dictionary?object=PERSON_DETAIL) selects its object.
  useEffect(() => {
    if (object) setSel(object);
  }, [object, nav]);
  if (loading) return <Loading what="the data dictionary" />;
  if (error || !data) return <LoadError what="dictionary.json" error={error ?? "empty"} />;
  const obj = data.objects.find((o) => o.name === sel) ?? data.objects[0];
  const tables = data.objects.filter((o) => o.kind === "table");
  const views = data.objects.filter((o) => o.kind === "view");

  return (
    <div className="page dict">
      <aside className="dict-nav">
        <h2 data-tip={DICT_HINTS.tables}>Tables</h2>
        {tables.map((o) => <button key={o.name} type="button" className={"dict-item" + (o.name === obj.name ? " active" : "")} data-tip={o.description || undefined} onClick={() => setSel(o.name)}><span>{o.name}</span><span className="dict-n">{fmtInt(o.rows)}</span></button>)}
        <h2 data-tip={DICT_HINTS.views}>Views</h2>
        {views.map((o) => <button key={o.name} type="button" className={"dict-item" + (o.name === obj.name ? " active" : "")} data-tip={o.description || undefined} onClick={() => setSel(o.name)}><span>{o.name}</span><span className="dict-n">{fmtInt(o.rows)}</span></button>)}
      </aside>
      <section className="card dict-main">
        <div className="eyebrow">{obj.kind === "view" ? "View" : "Table"} · {fmtInt(obj.rows)} rows · {obj.columns.length} columns</div>
        <h2 className="mono">{obj.name}</h2>
        <p className="card-note">{obj.description}</p>
        <h3 data-tip={DB_HINTS.rows}>Rows</h3>
        <WithDatabase what="Browsing rows">
          {(db, version) => <BrowseRows key={`${obj.name}:${version}`} db={db} name={obj.name} columns={obj.columns.map((c) => c.name)} find={obj.name === object ? filter : undefined} nav={nav} />}
        </WithDatabase>
        <button type="button" className={"section-toggle" + (columnsOpen ? " open" : "")} aria-expanded={columnsOpen} data-tip={DICT_HINTS.columnsToggle} onClick={() => setColumnsChoice(!columnsOpen)}>
          <span className="chev" aria-hidden="true">▸</span> Columns · {obj.columns.length}
          {!columnsOpen && <span className="section-peek">{obj.columns.slice(0, 6).map((c) => c.name).join(", ")}{obj.columns.length > 6 ? ", …" : ""}</span>}
        </button>
        {columnsOpen && <div className="table-scroll">
          <table className="site-table county-table">
            <thead><tr><th data-tip={DICT_HINTS.column}><span>Column</span></th><th data-tip={DICT_HINTS.type}><span>Type</span></th><th data-tip={DICT_HINTS.key}><span>Key</span></th></tr></thead>
            <tbody>{obj.columns.map((c) => <tr key={c.name}><td className="mono">{c.name}</td><td>{c.type || "—"}</td><td>{c.pk ? "PK" : ""}{c.notnull && !c.pk ? "not null" : ""}</td></tr>)}</tbody>
          </table>
        </div>}
        <p className="card-note">GOVERNMENT_STUDENT, PERSON_DETAIL, ENROLLMENT, STUDENT_COURSE and ACADEMIC_OUTCOME carry the names of the Ellucian ODS reporting views, and most of their columns do too. Each keeps only a few of the real columns, and the other tables are sandbox stand-ins: see Known simplifications in About.</p>
      </section>
    </div>
  );
}
