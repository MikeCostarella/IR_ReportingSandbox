import { useSyncExternalStore } from "react";
import { dataUrl } from "../hooks/useData";

/**
 * The whole synthetic database, loaded into the browser's memory on demand.
 *
 * tools/build-data.py stages it as public/data/ods.sqlite.gz. Here it is
 * fetched, unzipped and opened with sql.js (SQLite compiled to WebAssembly,
 * vendored under public/vendor/ and loaded with a script tag, so the bundle
 * and package.json are untouched). Nothing is downloaded until a view asks.
 *
 * The copy lives only in this tab: a query can change it, and a reload or
 * resetDatabase() brings back the original.
 */
export type Cell = string | number | null | Uint8Array;
export interface ResultSet { columns: string[]; values: Cell[][] }
export interface SqlDatabase { exec(sql: string, params?: Cell[]): ResultSet[]; close(): void }
interface SqlJsStatic { Database: new (data?: Uint8Array) => SqlDatabase }

declare global {
  interface Window { initSqlJs?: (config: { locateFile: (file: string) => string }) => Promise<SqlJsStatic> }
}

export type DbState =
  | { status: "idle" }
  | { status: "loading"; step: string; loaded: number; total: number }
  | { status: "ready"; db: SqlDatabase; bytes: number; version: number }
  | { status: "error"; message: string };

const VENDOR = `${import.meta.env.BASE_URL}vendor/`;
const DB_FILE = "ods.sqlite.gz";

let state: DbState = { status: "idle" };
let engine: SqlJsStatic | null = null;
let original: Uint8Array | null = null;
const listeners = new Set<() => void>();
const set = (next: DbState) => {
  state = next;
  listeners.forEach((l) => l());
};

function loadEngine(): Promise<SqlJsStatic> {
  return new Promise((resolve, reject) => {
    const start = () => {
      if (!window.initSqlJs) return reject(new Error("the SQLite engine did not load"));
      window.initSqlJs({ locateFile: (file) => VENDOR + file }).then(resolve, reject);
    };
    if (window.initSqlJs) return start();
    const tag = document.createElement("script");
    tag.src = VENDOR + "sql-wasm.js";
    tag.onload = start;
    tag.onerror = () => reject(new Error("could not load the SQLite engine"));
    document.head.appendChild(tag);
  });
}

/** Fetch with a running byte count, so the loader can show progress. */
async function fetchBytes(url: string, onProgress: (loaded: number, total: number) => void): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  const total = Number(res.headers.get("content-length")) || 0;
  if (!res.body) return new Uint8Array(await res.arrayBuffer());
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    onProgress(loaded, total);
  }
  const out = new Uint8Array(loaded);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/** Unzip when the bytes are gzip (a server may already have done it in transit). */
async function gunzip(bytes: Uint8Array): Promise<Uint8Array> {
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  if (typeof DecompressionStream === "undefined") throw new Error("this browser cannot unzip the database (it needs DecompressionStream)");
  // The cast only narrows the buffer type for the DOM typings; the bytes are an ordinary ArrayBuffer view.
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Start loading. Safe to call more than once; later calls do nothing. */
export function loadDatabase(): void {
  if (state.status === "loading" || state.status === "ready") return;
  set({ status: "loading", step: "Starting the SQLite engine", loaded: 0, total: 0 });
  (async () => {
    engine = await loadEngine();
    const zipped = await fetchBytes(dataUrl(DB_FILE), (loaded, total) => set({ status: "loading", step: "Downloading the database", loaded, total }));
    set({ status: "loading", step: "Unpacking", loaded: zipped.length, total: zipped.length });
    original = await gunzip(zipped);
    set({ status: "ready", db: new engine.Database(original), bytes: original.length, version: 1 });
  })().catch((e: unknown) => set({ status: "error", message: e instanceof Error ? e.message : String(e) }));
}

/** Throw away any changes made by queries and reopen the original copy. */
export function resetDatabase(): void {
  if (state.status !== "ready" || !engine || !original) return;
  state.db.close();
  set({ status: "ready", db: new engine.Database(original), bytes: original.length, version: state.version + 1 });
}

export function useDatabase(): DbState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

export interface QueryResult { columns: string[]; rows: Cell[][]; ms: number; sets: number }

/** Run SQL and return the last result set (a script may hold several statements). */
export function runQuery(db: SqlDatabase, sql: string, params?: Cell[]): QueryResult {
  const t0 = performance.now();
  const sets = db.exec(sql, params);
  const last = sets[sets.length - 1];
  return { columns: last?.columns ?? [], rows: last?.values ?? [], ms: performance.now() - t0, sets: sets.length };
}

export const fmtMb = (bytes: number): string => `${(bytes / 1048576).toFixed(1)} MB`;
