import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { AppView } from "../components/MainMenu";
import { CopyButton, Loading, LoadError } from "../components/Panels";
import { useData } from "../hooks/useData";
import { fmtInt } from "../lib/format";
import { MODEL_HINTS } from "../data/hints";
import type { ObjectModel, ObjectModelBox, ObjectModelTable } from "../types/data";

/**
 * Object Model: what one row stands for in each table and view, and which
 * columns join one to another. Everything on this tab is measured from the
 * synthetic database by tools/07_build_object_model.py.
 *
 * Hover or focus a diagram box, a line or a table card for more, then go on
 * to the Data Dictionary tab to browse a table or the SQL tab to query it.
 */

/** One table: its name, column count, key columns, and the hover preview. */
function TableCard({ t, hot, dim, onGo }: { t: ObjectModelTable; hot: boolean; dim: boolean; onGo: (v: AppView, query?: string) => void }) {
  const card = useRef<HTMLDivElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  // Open is state, not a CSS :hover rule: a card that ends up under a resting
  // pointer (after a tab switch or a scroll) must not show a panel that was
  // never placed.
  const [open, setOpen] = useState(false);
  // Put the panel under its card, or above it when there is no room below, and
  // keep it on screen. It overlaps the card by two pixels so the pointer can
  // move into it without the panel closing.
  const place = () => {
    const c = card.current, p = pop.current;
    if (!c || !p) return;
    const r = c.getBoundingClientRect();
    const x = Math.max(8, Math.min(r.left, window.innerWidth - p.offsetWidth - 12));
    let y = r.bottom - 2;
    if (y + p.offsetHeight > window.innerHeight - 8) y = Math.max(8, r.top - p.offsetHeight + 2);
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
  };
  // A mouse click focuses the card, which would pin its panel open after the
  // pointer leaves. Let go of that focus on the way out; keyboard focus stays.
  const release = () => {
    const a = document.activeElement;
    if (a instanceof HTMLElement && card.current?.contains(a) && !a.matches(":focus-visible")) a.blur();
  };
  // Place before the first paint of the open panel, so it never flashes at the corner.
  useLayoutEffect(() => {
    if (open) place();
  }, [open]);
  // The panel is fixed to the window, so it would be left behind by a scroll.
  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);
  const v = t.preview;
  return (
    <div
      ref={card}
      className={`om-card om-${t.layer}${open ? " om-open" : ""}${hot ? " om-hot" : ""}${dim ? " om-dim" : ""}`}
      data-table={t.table}
      tabIndex={0}
      onMouseEnter={() => setOpen(true)}
      // A card that appeared under a resting pointer gets no mouseenter; the first move opens it.
      onMouseMove={() => { if (!open) setOpen(true); }}
      onMouseLeave={() => { release(); setOpen(false); }}
      onFocus={() => setOpen(true)}
      onBlur={(e) => { if (!card.current?.contains(e.relatedTarget as Node | null)) setOpen(false); }}
    >
      {/* Two lines, so the whole grid fits a window: what the table holds is in the hover panel. */}
      <div className="om-head"><span className="om-name">{t.name}</span><span className="om-meta">{t.columns} columns</span></div>
      <div className="om-keys">{t.keys.join(" + ")}</div>
      <div ref={pop} className="om-pop" role="group" aria-label={`Preview of ${t.table}`}>
        <div className="om-pop-name">{t.table}</div>
        {t.note && <div className="om-pop-note">{t.note}</div>}
        {v.state === "rows" && (
          <>
            <div className="om-pop-meta">{fmtInt(v.total)} made-up rows. First {v.rows.length} shown, {v.cols.length} of {v.ncols} columns, key columns first.</div>
            <table className="om-pop-rows">
              <thead><tr>{v.cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>{v.rows.map((row, i) => <tr key={i}>{row.map((x, j) => (x == null ? <td key={j} className="nul">null</td> : <td key={j}>{x}</td>))}</tr>)}</tbody>
            </table>
          </>
        )}
        {v.state === "empty" && <div className="om-pop-meta">No rows in the sandbox.</div>}
        {(v.state === "rows" || v.state === "empty") && (
          <div className="btn-row">
            <button type="button" className="copy-btn" onClick={() => onGo("dictionary", `object=${t.table}`)}>Browse in the Data Dictionary ›</button>
            {v.state === "rows" && <button type="button" className="copy-btn" onClick={() => onGo("sql", `table=${t.table}`)}>Query in SQL ›</button>}
          </div>
        )}
      </div>
    </div>
  );
}

type Go = (v: AppView, query?: string) => void;
type Hover = { kind: "box" | "link"; id: string; rect: DOMRect };

/** One line of the key test: do the key columns identify a single row? */
function keyVerdict(t: ObjectModelTable): { text: string; tone?: "bad" | "dim" } {
  const k = t.key;
  if (k.state === "duplicates") return { text: `No. ${fmtInt(k.rows)} rows but ${fmtInt(k.distinct)} distinct keys: ${fmtInt(k.rows - k.distinct)} repeated.`, tone: "bad" };
  if (k.state === "empty") return { text: "No rows in the sandbox to test.", tone: "dim" };
  if (k.declared) return { text: `Yes, declared. It is the table's primary key, so the database enforces it. ${fmtInt(k.rows)} rows.` };
  return { text: `Yes, tested. A view has no key to declare. ${fmtInt(k.rows)} rows, ${fmtInt(k.distinct)} distinct keys.` };
}

/**
 * The seven-object diagram. Hover or focus a box for what lives at that grain:
 * how many there are, how they relate to their neighbours, and whether each
 * table's key holds. Hover a line for the ratio across it and the join,
 * written out and ready to run. One panel serves the whole diagram; it stays
 * open while the pointer travels from the box or line into it.
 */
function Diagram({ data, onGo, onHot, onShow }: { data: ObjectModel; onGo: Go; onHot: (tables: string[]) => void; onShow: (title: string, tables: string[]) => void }) {
  const d = data.diagram;
  const [hover, setHover] = useState<Hover | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const pop = useRef<HTMLDivElement>(null);
  const cancel = () => {
    if (timer.current !== undefined) window.clearTimeout(timer.current);
    timer.current = undefined;
  };
  const show = (kind: Hover["kind"], id: string, el: Element) => {
    cancel();
    setHover((h) => (h && h.kind === kind && h.id === id ? h : { kind, id, rect: el.getBoundingClientRect() }));
  };
  // A short grace period, so leaving a thin line on the way to its panel does not close it.
  const hideSoon = () => {
    cancel();
    timer.current = window.setTimeout(() => setHover(null), 200);
  };
  const hideNow = () => {
    cancel();
    setHover(null);
  };
  useEffect(() => cancel, []);
  // The panel is fixed to the window, so a scroll of the page would leave it behind.
  useEffect(() => {
    if (!hover) return;
    const close = (e: Event) => {
      if (e.target instanceof Node && pop.current?.contains(e.target)) return; // scrolling the SQL inside the panel
      hideNow();
    };
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [hover]);
  // Under the box or line, or above it when there is no room below; kept on screen.
  useLayoutEffect(() => {
    const p = pop.current;
    if (!hover || !p) return;
    const r = hover.rect;
    const x = Math.max(8, Math.min(r.left, window.innerWidth - p.offsetWidth - 12));
    let y = r.bottom - 2;
    if (y + p.offsetHeight > window.innerHeight - 8) y = Math.max(8, r.top - p.offsetHeight + 2);
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
  }, [hover]);

  const box = hover?.kind === "box" ? d.boxes.find((b) => b.id === hover.id) : undefined;
  const link = hover?.kind === "link" ? d.links.find((l) => l.id === hover.id) : undefined;
  const boxId = box?.id;
  // Light up the matching table cards in the grid below.
  useEffect(() => {
    onHot(boxId ? d.boxes.find((b) => b.id === boxId)?.tables ?? [] : []);
  }, [boxId, d, onHot]);

  const byBox = Object.fromEntries(d.boxes.map((b) => [b.id, b]));
  const byTable = Object.fromEntries(data.tables.map((t) => [t.table, t]));
  const showInGrid = (b: ObjectModelBox) => {
    hideNow();
    onShow(b.title, b.tables);
  };
  const runSql = (sql: string) => onGo("sql", `q=${encodeURIComponent(sql)}`);
  const act = (fn: () => void) => (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fn();
    }
  };

  return (
    <>
      <div className="table-scroll">
        <svg className="om-svg" viewBox={d.viewBox} role="group" aria-label="Person to student-term to registration to section to term, with degree hanging off person and program off student-term">
          {d.links.map((l) => {
            const P = byBox[l.parent], C = byBox[l.child];
            const h = l.orient === "h";
            const [x1, y1, x2, y2] = h ? [l.x1!, l.y!, l.x2!, l.y!] : [l.x!, l.y1!, l.x!, l.y2!];
            return (
              <g key={l.id} className={"om-link" + (link?.id === l.id ? " on" : "")} tabIndex={0} role="button"
                aria-label={`One ${P.noun}, many ${C.nouns}. Press Enter to run the join in SQL.`}
                onMouseEnter={(e) => show("link", l.id, e.currentTarget)} onMouseMove={(e) => show("link", l.id, e.currentTarget)} onMouseLeave={hideSoon}
                onFocus={(e) => show("link", l.id, e.currentTarget)} onBlur={hideSoon} onKeyDown={act(() => runSql(l.sql))}>
                <line className="edge" x1={x1} y1={y1} x2={x2} y2={y2} />
                <line className="om-hit" x1={x1} y1={y1} x2={x2} y2={y2} />
                {h ? (
                  <>
                    <text className="card1" x={x1 + 6} y={y1 - 7} textAnchor="start">{l.start}</text>
                    <text className="card1" x={x2 - 6} y={y1 - 7} textAnchor="end">{l.end}</text>
                  </>
                ) : (
                  <>
                    <text className="card1" x={x1 + 8} y={y1 + 15} textAnchor="start">{l.start}</text>
                    <text className="card1" x={x1 + 8} y={y2 - 7} textAnchor="start">{l.end}</text>
                  </>
                )}
              </g>
            );
          })}
          {d.boxes.map((b) => (
            <g key={b.id} className={"om-box" + (box?.id === b.id ? " on" : "")} tabIndex={0} role="button"
              aria-label={`${b.title}${b.count != null ? `: ${fmtInt(b.count)} ${b.nouns} in the sandbox` : ""}. Press Enter to show its tables in the grid.`}
              onMouseEnter={(e) => show("box", b.id, e.currentTarget)} onMouseMove={(e) => show("box", b.id, e.currentTarget)} onMouseLeave={hideSoon}
              onFocus={(e) => show("box", b.id, e.currentTarget)} onBlur={hideSoon} onClick={() => showInGrid(b)} onKeyDown={act(() => showInGrid(b))}>
              <rect className="b" x={b.x} y={b.y} width={b.w} height={b.h} rx={6} />
              <text className="bt" x={b.x + b.w / 2} y={b.y + 23}>{b.title}</text>
              <text className="bs" x={b.x + b.w / 2} y={b.y + 41}>{b.sub}</text>
              {/* How many, as a caption: above the top row, below the bottom row, clear of the lines. */}
              {b.count != null && <text className="bn" x={b.x + b.w / 2} y={b.y < 100 ? b.y - 6 : b.y + b.h + 14}>{fmtInt(b.count)} {b.nouns}</text>}
            </g>
          ))}
        </svg>
      </div>
      {hover && (
        <div ref={pop} className="om-pop om-pop-free" role="group" aria-label={box ? `About ${box.title}` : "About this join"} onMouseEnter={cancel} onMouseLeave={hideSoon}>
          {box && (
            <>
              <div className="om-pop-title">{box.title}</div>
              <div className="om-pop-meta">{box.desc} Key: <span className="mono">{box.key}</span>.</div>
              {box.count != null && <p><b>{fmtInt(box.count)} {box.nouns}</b> in the sandbox, counted in <span className="mono">{box.countedIn}</span>.</p>}
              <ul>
                {d.links.filter((l) => l.stats && (l.parent === box.id || l.child === box.id)).map((l) => {
                  const s = l.stats!, P = byBox[l.parent], C = byBox[l.child];
                  const none = s.parents - s.withChildren;
                  return (
                    <li key={l.id}>
                      {s.avg} {s.avg === 1 ? C.noun : C.nouns} per {P.noun} on average, from {s.min} to {s.max}.
                      {l.parent === box.id && none > 0 ? ` ${fmtInt(none)} ${P.nouns} have none.` : ""}
                    </li>
                  );
                })}
              </ul>
              <table className="om-pop-rows">
                <thead><tr><th>Table at this grain</th><th>Rows</th><th>Does its key identify one row?</th></tr></thead>
                <tbody>
                  {box.tables.map((name) => {
                    const t = byTable[name];
                    if (!t) return null;
                    const v = keyVerdict(t);
                    return (
                      <tr key={name}>
                        <td><span className={`om-sw om-${t.layer}`} />{t.table}<div className="om-keys">{t.keys.join(" + ")}</div></td>
                        <td className="num">{t.key.state === "unique" || t.key.state === "duplicates" ? fmtInt(t.key.rows) : t.key.state === "empty" ? "0" : ""}</td>
                        <td className={v.tone}>{v.text}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="btn-row"><button type="button" className="copy-btn" onClick={() => showInGrid(box)}>Find {box.tables.length === 1 ? "it" : `these ${box.tables.length}`} in the grid below ↓</button></div>
              <div className="om-pop-foot">Made-up data, so these figures describe the sandbox. On a real reporting system, where most of what you query is a view, the key test is the first one to run.</div>
            </>
          )}
          {link && (() => {
            const P = byBox[link.parent], C = byBox[link.child], s = link.stats;
            const none = s ? s.parents - s.withChildren : 0;
            return (
              <>
                <div className="om-pop-title">One {P.noun}, many {C.nouns}</div>
                <div className="om-pop-meta">Joined on <span className="mono">{link.on.join(" + ")}</span>.</div>
                {s && (
                  <p>
                    {fmtInt(s.childRows)} {C.nouns} for {fmtInt(s.withChildren)} {P.nouns}: {s.avg} each on average, from {s.min} to {s.max}.
                    {none > 0 ? ` ${fmtInt(none)} ${P.nouns} have none.` : ""}
                  </p>
                )}
                {s && s.orphans > 0 && (
                  <p className="om-warn">{fmtInt(s.orphans)} {P.nouns} appear in <span className="mono">{link.childTable}</span> but have no row in <span className="mono">{link.parentTable}</span>.</p>
                )}
                <pre className="om-sql">{link.sql}</pre>
                <div className="btn-row">
                  <button type="button" className="copy-btn" onClick={() => runSql(link.sql)}>Run in SQL ›</button>
                  <CopyButton text={link.sql} label="Copy SQL" />
                </div>
              </>
            );
          })()}
        </div>
      )}
    </>
  );
}

export default function ObjectModelView({ onGo }: { onGo: (v: AppView, query?: string) => void }) {
  const { data, error, loading } = useData<ObjectModel>("object_model.json");
  // Tables to light up in the grid: while a diagram box is hovered, and for a
  // moment after "Show these in the grid".
  const [hot, setHot] = useState<string[]>([]);
  // "Find these in the grid": the grid is put into a mode that stays until it
  // is cleared. The chosen cards pulse and keep their outline, every other card
  // is dimmed, and a bar above the grid says what is being shown. `n` restarts
  // the scroll and the pulse when the same box is chosen twice.
  const [focus, setFocus] = useState<{ title: string; tables: string[]; n: number } | null>(null);
  const onHot = useCallback((tables: string[]) => setHot(tables), []);
  const focusBar = useRef<HTMLDivElement>(null);
  const showInGrid = useCallback((title: string, tables: string[]) => setFocus((f) => ({ title, tables, n: (f?.n ?? 0) + 1 })), []);
  useEffect(() => {
    if (focus) focusBar.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [focus]);
  const flash = focus?.tables ?? [];
  // The longer explanation opens under the diagram when asked for, so the diagram and the grid fit one window.
  const [notesOpen, setNotesOpen] = useState(false);
  if (loading) return <Loading what="the object model" />;
  if (error || !data) return <LoadError what="object_model.json" error={error ?? "empty"} />;

  // An object with more than two tables in one layer (the reference tables, the
  // survey's own cells) would make its column five cards tall. Those objects get
  // a row of their own under the grid, with their cards side by side.
  const cardsAt = (layer: string, object: string) => data.tables.filter((t) => t.layer === layer && t.object === object);
  const isWide = (object: string) => data.layers.some((l) => cardsAt(l.id, object).length > 2);
  const cols = data.objects.filter((o) => !isWide(o.id));
  const wide = data.objects.filter((o) => isWide(o.id));
  const card = (t: ObjectModelTable) => <TableCard key={t.table} t={t} hot={hot.includes(t.table) || flash.includes(t.table)} dim={!!focus && !flash.includes(t.table)} onGo={onGo} />;

  return (
    <div className="page om">
      <section className="card wide">
        <div className="om-h">
          <h2 data-tip={MODEL_HINTS.model}>The model: seven objects and how they join</h2>
          <span className="card-note"><b>Hover a box or a line</b> for the counts, the key test and the join. <b>Click a box</b> to pick out its tables in the grid.</span>
          <button type="button" className={"section-toggle om-why" + (notesOpen ? " open" : "")} aria-expanded={notesOpen} data-tip={MODEL_HINTS.notes} onClick={() => setNotesOpen(!notesOpen)}>
            <span className="chev" aria-hidden="true">▸</span> Why the grain matters
          </button>
        </div>
        <Diagram data={data} onGo={onGo} onHot={onHot} onShow={showInGrid} />
        {notesOpen && (
          <div className="prose om-notes">
            <div dangerouslySetInnerHTML={{ __html: data.modelNoteHtml }} />
            <div dangerouslySetInnerHTML={{ __html: data.notesHtml }} />
            <p className="fineprint">
              Built {data.built} by <code>tools/07_build_object_model.py</code> from the synthetic database: {data.shown} tables and views.
            </p>
          </div>
        )}
      </section>

      <section className="card wide">
        <div className="om-h">
          <h2 data-tip={MODEL_HINTS.grid}>Where each object lives</h2>
          <span className="card-note">Same column, same grain, same key. <b>Hover a card</b> for what it holds and its first rows, then browse or query it.</span>
        </div>
        {focus && (
          <div ref={focusBar} className="om-focus-bar" role="status">
            <span>Showing the <b>{focus.tables.length}</b> {focus.tables.length === 1 ? "table" : "tables and views"} at the <b>{focus.title}</b> grain. The rest are dimmed.</span>
            <button type="button" className="copy-btn" onClick={() => setFocus(null)}>Show all ×</button>
          </div>
        )}
        <div className="table-scroll">
          <table key={focus?.n ?? 0} className={"om-grid" + (focus ? " om-focus" : "")}>
            <thead>
              <tr>
                <th />
                {cols.map((o) => <th key={o.id} className="om-obj" data-tip={`${o.name}: ${o.desc} Key: ${o.key}.`}><div>{o.name}</div><div className="om-keys">{o.key}</div></th>)}
              </tr>
            </thead>
            <tbody>
              {data.layers.map((l) => (
                <tr key={l.id}>
                  <th className={`om-layer om-${l.id}`}><div className="om-layer-label" data-tip={MODEL_HINTS.layers[l.id]}><div>{l.name}</div><div className="om-layer-desc">{l.desc}</div></div></th>
                  {cols.map((o) => {
                    const cards = cardsAt(l.id, o.id);
                    return <td key={o.id}>{cards.length ? cards.map(card) : <div className="om-none">none</div>}</td>;
                  })}
                </tr>
              ))}
              {wide.flatMap((o) => data.layers.filter((l) => cardsAt(l.id, o.id).length > 0).map((l) => (
                <tr key={`${o.id}:${l.id}`}>
                  <th className={`om-layer om-${l.id}`}><div className="om-layer-label" data-tip={`${o.name}: ${o.desc} Key: ${o.key}. ${MODEL_HINTS.layers[l.id]}`}><div>{o.name}</div><div className="om-layer-desc">{l.name} · {o.key}</div></div></th>
                  <td colSpan={cols.length}><div className="om-flow">{cardsAt(l.id, o.id).map(card)}</div></td>
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      </section>

    </div>
  );
}
