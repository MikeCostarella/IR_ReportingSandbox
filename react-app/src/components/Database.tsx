import type { ReactNode } from "react";
import { fmtMb, loadDatabase, useDatabase, type Cell, type SqlDatabase } from "../lib/db";
import { useData } from "../hooks/useData";
import { DB_HINTS } from "../data/hints";
import type { Manifest } from "../types/data";

/**
 * Gate for anything that needs the in-memory database: a button to load it,
 * progress while it loads, then the children with the open database.
 */
export function WithDatabase({ what, children }: { what: string; children: (db: SqlDatabase, version: number) => ReactNode }) {
  const state = useDatabase();
  const manifest = useData<Manifest>("manifest.json").data;
  if (state.status === "ready") return <>{children(state.db, state.version)}</>;
  if (state.status === "loading") {
    const pct = state.total ? Math.round((100 * state.loaded) / state.total) : null;
    return (
      <div className="db-gate" role="status">
        <div>{state.step}{state.loaded ? ` · ${fmtMb(state.loaded)}${state.total ? ` of ${fmtMb(state.total)}` : ""}` : ""}…</div>
        <div className="db-bar"><span style={{ width: `${pct ?? 15}%` }} /></div>
      </div>
    );
  }
  return (
    <div className="db-gate">
      {state.status === "error" && <div className="db-error">Could not load the database: {state.message}.</div>}
      <div className="db-ask">
        <button type="button" className="btn btn-zoom" data-tip={DB_HINTS.load} onClick={loadDatabase}>
          {state.status === "error" ? "Try again" : "Load the database"}
        </button>
        <p>
          {what} needs the whole synthetic database: {manifest?.dbGzBytes ? `a ${fmtMb(manifest.dbGzBytes)} download` : "one download"} that
          opens in this browser tab's memory{manifest?.dbBytes ? ` (${fmtMb(manifest.dbBytes)} unpacked)` : ""}. No server is involved, and every row is made up.
        </p>
      </div>
    </div>
  );
}

export const show = (v: Cell): string => (v instanceof Uint8Array ? `[${v.length} bytes]` : String(v));

/**
 * A plain result grid: header row, then values. Null is shown as a dim "null".
 * With onRowClick, each row is a button: click it, or focus it and press Enter.
 */
export function RowsTable({ columns, rows, onRowClick }: { columns: string[]; rows: Cell[][]; onRowClick?: (index: number) => void }) {
  if (columns.length === 0) return null;
  return (
    <div className="table-scroll db-rows">
      <table className="site-table county-table small">
        <thead><tr>{columns.map((c, i) => <th key={i}><span>{c}</span></th>)}</tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr
              key={i}
              className={onRowClick ? "db-row-link" : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              onClick={onRowClick ? () => onRowClick(i) : undefined}
              onKeyDown={onRowClick ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onRowClick(i); } } : undefined}
            >
              {r.map((v, j) => (v == null
                ? <td key={j} className="mono db-null">null</td>
                : <td key={j} className={"mono" + (typeof v === "number" ? " t-num" : "")}>{show(v)}</td>))}
            </tr>
          ))}
          {rows.length === 0 && <tr><td colSpan={columns.length} className="card-note">No rows.</td></tr>}
        </tbody>
      </table>
    </div>
  );
}
