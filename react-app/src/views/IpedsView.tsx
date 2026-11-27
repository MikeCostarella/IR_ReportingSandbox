import { useMemo, useState } from "react";
import BarChart from "../components/BarChart";
import { CopyButton, Loading, LoadError } from "../components/Panels";
import { dataUrl, useData } from "../hooks/useData";
import { fmtInt, fmtNum, RACE_LABEL, RACE_SHORT } from "../lib/format";
import type { E12 } from "../types/data";

export function useIpedsCsv(): { header: string[]; rows: (string | number)[][] } | null {
  const { data } = useData<E12>("e12.json");
  return useMemo(() => {
    if (!data) return null;
    return {
      header: ["PART", "LINE", "RACE", "SEX", "COUNT"],
      rows: data.partA.cells.map((c) => ["A", c.LINE ?? "", c.RACE ?? "", c.SEX ?? "", c.COUNT ?? ""]),
    };
  }, [data]);
}

type Tab = "cells" | "file" | "rules";

export default function IpedsView() {
  const { data, error, loading } = useData<E12>("e12.json");
  const [tab, setTab] = useState<Tab>("cells");
  if (loading) return <Loading what="the IPEDS file" />;
  if (error || !data) return <LoadError what="e12.json" error={error ?? "empty"} />;

  const races = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const lines = data.partA.byLine.map((l) => l.line);
  const cell = (line: number, race: number, sex: number) => data.partA.cells.find((c) => c.LINE === line && c.RACE === race && c.SEX === sex)?.COUNT ?? 0;
  const lineTotal = (line: number) => data.partA.byLine.find((l) => l.line === line)?.count ?? 0;
  const fileText = data.keyValueLines.join("\n") + "\n";

  return (
    <div className="page">
      <section className="tiles">
        <div className="tile"><div className="tile-label">Unduplicated 12-month headcount</div><div className="tile-value">{fmtInt(data.unduplicatedHeadcount)}</div><div className="tile-sub">July 1, 2025 – June 30, 2026</div></div>
        <div className="tile"><div className="tile-label">Part A cells</div><div className="tile-value">{fmtInt(data.partA.cells.length)}</div><div className="tile-sub">{fmtInt(data.partATotal)} students by line × race × sex</div></div>
        <div className="tile"><div className="tile-label">UG credit hours (Part B)</div><div className="tile-value">{fmtInt(data.partB.CREDHRSU)}</div><div className="tile-sub">GR {fmtInt(data.partB.CREDHRSG)} · doctoral FTE {fmtNum(data.partB.RDOCFTE, 2)}</div></div>
        <div className="tile"><div className="tile-label">Upload file</div><div className="tile-value small">{data.lineCount} lines</div><div className="tile-sub">{data.heldBack.length ? `${data.heldBack.length} cells held back by edits` : "no cells held back"}</div></div>
      </section>

      <div className="seg tabs-inline" role="tablist" aria-label="IPEDS views">
        <button type="button" role="tab" aria-selected={tab === "cells"} className={tab === "cells" ? "active" : ""} onClick={() => setTab("cells")}>Survey cells</button>
        <button type="button" role="tab" aria-selected={tab === "file"} className={tab === "file" ? "active" : ""} onClick={() => setTab("file")}>Key-value upload file</button>
        <button type="button" role="tab" aria-selected={tab === "rules"} className={tab === "rules" ? "active" : ""} onClick={() => setTab("rules")}>How the cells are derived</button>
      </div>

      {tab === "cells" && (
        <>
          <section className="card wide">
            <h2>Part A — unduplicated headcount by line, race/ethnicity and sex</h2>
            <div className="table-scroll">
              <table className="site-table county-table matrix">
                <thead>
                  <tr><th rowSpan={2}><span>Line</span></th><th rowSpan={2}><span>Category</span></th>
                    {races.map((r) => <th key={r} colSpan={2} className="t-num"><span title={RACE_LABEL[r]}>{RACE_SHORT[r]}</span></th>)}
                    <th rowSpan={2} className="t-num"><span>Total</span></th></tr>
                  <tr>{races.map((r) => <><th key={r + "m"} className="t-num sub"><span>M</span></th><th key={r + "w"} className="t-num sub"><span>W</span></th></>)}</tr>
                </thead>
                <tbody>
                  {lines.map((ln) => (
                    <tr key={ln}>
                      <td className="t-num mono">{ln}</td>
                      <td className="t-name">{data.partA.byLine.find((l) => l.line === ln)?.label}</td>
                      {races.map((r) => <><td key={r + "m"} className="t-num">{cell(ln, r, 1) || ""}</td><td key={r + "w"} className="t-num">{cell(ln, r, 2) || ""}</td></>)}
                      <td className="t-num"><b>{fmtInt(lineTotal(ln))}</b></td>
                    </tr>
                  ))}
                  <tr className="total-row">
                    <td /><td className="t-name">Total</td>
                    {races.map((r) => <><td key={r + "m"} className="t-num">{fmtInt(lines.reduce((a, ln) => a + cell(ln, r, 1), 0))}</td><td key={r + "w"} className="t-num">{fmtInt(lines.reduce((a, ln) => a + cell(ln, r, 2), 0))}</td></>)}
                    <td className="t-num"><b>{fmtInt(data.partATotal)}</b></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p className="card-note">Students of unknown sex ({fmtInt(data.partD.FYSEXUG + data.partD.FYSEXG)}) are reported in Part D, not here, so Part A + Part D{data.heldBack.length ? ` + the ${data.heldBack.reduce((a, c) => a + Number(c.COUNT ?? 0), 0)} students in held-back cells` : ""} = the unduplicated headcount of {fmtInt(data.unduplicatedHeadcount)}.</p>
          </section>

          <div className="grid-2">
            <section className="card"><h2>Part A by line</h2><BarChart bars={data.partA.byLine.map((l) => ({ label: `Line ${l.line}`, value: l.count, hint: l.label }))} title="Part A by line" /></section>
            <section className="card"><h2>Part A by race/ethnicity</h2><BarChart bars={data.partA.byRace.map((r) => ({ label: RACE_SHORT[r.race] ?? r.label, value: r.count, hint: r.label }))} title="Part A by race" /></section>
            <section className="card">
              <h2>Part B — instructional activity</h2>
              <div className="kv-grid">
                <div className="kv"><span className="kv-label">CREDHRSU</span><span className="kv-val">{fmtInt(data.partB.CREDHRSU)} undergraduate credit hours</span></div>
                <div className="kv"><span className="kv-label">CONTHRS</span><span className="kv-val">{fmtInt(data.partB.CONTHRS)} undergraduate clock hours (credit-hour institution)</span></div>
                <div className="kv"><span className="kv-label">CREDHRSG</span><span className="kv-val">{fmtInt(data.partB.CREDHRSG)} graduate credit hours, excluding doctoral</span></div>
                <div className="kv"><span className="kv-label">RDOCFTE</span><span className="kv-val">{fmtNum(data.partB.RDOCFTE, 2)} doctoral FTE (doctoral credit hours ÷ 18)</span></div>
              </div>
            </section>
            <section className="card">
              <h2>Part C — distance education</h2>
              <div className="table-scroll"><table className="site-table county-table"><thead><tr><th><span>Line</span></th><th><span>Group</span></th><th className="t-num"><span>Exclusively DE</span></th><th className="t-num"><span>Some DE</span></th></tr></thead>
                <tbody>{data.partC.map((c) => <tr key={c.LINE}><td className="mono">{c.LINE}</td><td className="t-name">{c.label}</td><td className="t-num">{fmtInt(c.ENROLL_EXCLUSIVE)}</td><td className="t-num">{fmtInt(c.ENROLL_SOME)}</td></tr>)}</tbody></table></div>
            </section>
            <section className="card">
              <h2>Parts D and F</h2>
              <div className="kv-grid">
                <div className="kv"><span className="kv-label">FYSEXUG</span><span className="kv-val">{fmtInt(data.partD.FYSEXUG)} undergraduates of unknown sex</span></div>
                <div className="kv"><span className="kv-label">FYSEXG</span><span className="kv-val">{fmtInt(data.partD.FYSEXG)} graduates of unknown sex</span></div>
                <div className="kv"><span className="kv-label">ENROLLHS</span><span className="kv-val">{data.partF.ENROLLHS === 1 ? "Yes" : "No"} — enrolls high-school students for credit</span></div>
                <div className="kv"><span className="kv-label">ENROLLHS_WITHIN</span><span className="kv-val">{data.partF.ENROLLHS_WITHIN === 1 ? "Yes" : data.partF.ENROLLHS_WITHIN === 2 ? "No" : "n/a"} — within a dual-enrollment program (College Credit Plus)</span></div>
                <div className="kv"><span className="kv-label">ENROLLHS_OUTSIDE</span><span className="kv-val">{data.partF.ENROLLHS_OUTSIDE === 1 ? "Yes" : data.partF.ENROLLHS_OUTSIDE === 2 ? "No" : "n/a"} — outside a dual-enrollment program</span></div>
              </div>
            </section>
            <section className="card">
              <h2>Part E — high-school students by race/ethnicity and sex</h2>
              <BarChart bars={races.map((r) => ({ label: RACE_SHORT[r], value: data.partE.cells.filter((c) => c.RACE === r).reduce((a, c) => a + (c.COUNT ?? 0), 0), hint: RACE_LABEL[r] })).filter((b) => b.value > 0)} title="Part E" />
              <p className="card-note">{fmtInt(data.partE.total)} high-school students, all enrolled through College Credit Plus.</p>
            </section>
          </div>
        </>
      )}

      {tab === "file" && (
        <section className="card wide">
          <div className="card-head">
            <h2>{data.file}</h2>
            <div className="btn-row">
              <a className="btn btn-zoom" href={dataUrl(data.file)} download>Download .txt</a>
              <a className="btn btn-gmap" href={dataUrl("12MonthEnrollment_readable.csv")} download>Readable .csv</a>
              <CopyButton text={fileText} label="Copy all lines" />
            </div>
          </div>
          <p className="card-note">
            IPEDS "Key Value Pair File (*.txt)": one survey cell per line, comma-separated KEY=VALUE pairs, every line starting
            with UNITID, SURVSECT and PART. Uploaded through the IPEDS Data Collection System (Import → Key Value Pair) in
            the collection window; the system runs its edits on import and the keyholder locks the survey after the edits clear.
            This file is in the order IPEDS wants: Part A, then C (the expansion of A), then B, D, E and F.
          </p>
          <pre className="filebox" aria-label="key-value upload file">{fileText}</pre>
          {data.heldBack.length > 0 && (
            <div className="note">
              {data.heldBack.length} cell{data.heldBack.length > 1 ? "s" : ""} held back from the file because the race/ethnicity category is outside 1–9
              (see Edit Checks, E12-01). IPEDS would reject the whole import otherwise.
            </div>
          )}
        </section>
      )}

      {tab === "rules" && (
        <section className="card wide prose">
          <h2>How the cells are derived</h2>
          <p>Everything on this tab comes from <code>tools/sql/020_ipeds_e12_views.sql</code>: a view that collapses the term rows in <code>GOVERNMENT_STUDENT</code> to one row per student for the 12-month window, and five aggregating views, one per Part.</p>
          <h3>Unduplicating</h3>
          <p>A student enrolled in Summer 2025, Fall 2025 and Spring 2026 is one row. Where IPEDS leaves the institution a choice, the sandbox's rule is written in the view header: level is the student's level in the <b>last</b> term enrolled; full/part-time is the attendance status in the <b>first</b> term enrolled; first-time and transfer-in are set if the student entered that way in any term of the window.</p>
          <h3>Lines (4-year degree-granting)</h3>
          <table className="site-table county-table small"><thead><tr><th><span>Line</span></th><th><span>Who</span></th></tr></thead>
            <tbody>{data.partA.byLine.map((l) => <tr key={l.line}><td className="mono">{l.line}</td><td>{l.label}</td></tr>)}</tbody></table>
          <h3>Race/ethnicity rollup</h3>
          <p>Nonresident aliens first (category 1, whatever their race), then Hispanic/Latino (2), then by the race indicators: none selected → unknown (9), more than one → two or more races (8), otherwise the single race (3–7). This is the derivation in <code>010_derive.sql</code>; Banner's own GORRACE/GORPRAC rollup produces the same field in the real ODS.</p>
          <h3>Instructional activity</h3>
          <p>Credit hours sum every counted registration (status RE) in the window, split by the section's course level. Doctoral hours are taken out of the graduate total and reported as an FTE using the institution's divisor.</p>
          <h3>Distance education</h3>
          <p>Across the whole window: all counted registrations in online sections → exclusively distance education; at least one online and at least one not → some.</p>
        </section>
      )}
    </div>
  );
}
