import { useEffect, useMemo, useState } from "react";
import BarChart from "../components/BarChart";
import { CopyButton, Loading, LoadError } from "../components/Panels";
import { dataUrl, useData } from "../hooks/useData";
import { fmtInt } from "../lib/format";
import type { Hei, HeiLayoutField } from "../types/data";
import { HEI_HINTS } from "../data/hints";

/** Hover text for one SN / SE field: its name, its columns when known, and what it holds. */
function fieldTip(name: string, cols?: string): string {
  const what = HEI_HINTS.fields[name];
  return `${name.replace(/_H$/, "").replace(/_/g, " ")}${cols ? ` (columns ${cols})` : ""}${what ? `. ${what}` : ""}`;
}

export function useHeiCsv(): { header: string[]; rows: (string | number)[][] } | null {
  const { data } = useData<Hei>("hei.json");
  return useMemo(() => {
    if (!data) return null;
    return {
      header: ["Field", "Start", "End", "Length", "Type", "Justify", "Valid codes"],
      rows: data.sn.layout.map((f) => [f.name, f.start, f.end, f.length, f.kind, f.justify, f.domain ? f.domain.join(" ") : ""]),
    };
  }, [data]);
}

type Tab = "sn" | "se" | "codes";

const FIELD_COLORS = ["#5bc4f5", "#ffb300", "#8fd18f", "#f08a8a", "#c9a0ff", "#5bc4f5", "#ffb300", "#8fd18f", "#f08a8a", "#c9a0ff", "#5bc4f5", "#ffb300", "#8fd18f", "#f08a8a"];

/** A fixed-width record rendered with each field coloured and a column ruler. */
function Record({ text, layout }: { text: string; layout: HeiLayoutField[] }) {
  return (
    <div className="fw-record" aria-label={text}>
      {layout.map((f, i) => (
        <span key={f.name} className="fw-field" style={{ background: FIELD_COLORS[i % FIELD_COLORS.length] + "33", borderColor: FIELD_COLORS[i % FIELD_COLORS.length] }} data-tip={fieldTip(f.name, f.start === f.end ? String(f.start) : `${f.start}-${f.end}`)}>
          {text.slice(f.start - 1, f.end).replace(/ /g, " ")}
        </span>
      ))}
    </div>
  );
}

function Ruler({ length }: { length: number }) {
  const tens = Array.from({ length }, (_, i) => ((i + 1) % 10 === 0 ? String(Math.floor((i + 1) / 10)) : " "));
  const ones = Array.from({ length }, (_, i) => String((i + 1) % 10));
  return (
    <div className="fw-ruler" aria-hidden="true" data-tip={HEI_HINTS.cards.ruler}>
      <div>{tens.join("").replace(/ /g, " ")}</div>
      <div>{ones.join("")}</div>
    </div>
  );
}

const asTab = (v: string | undefined): Tab => (v === "se" || v === "codes" ? v : "sn");

/** The order HEI files go in, parents before children. Only SE and SN are built in the sandbox. */
const HEI_ORDER: { code: string; name: string; what: string; tab?: Tab; confirm?: boolean }[] = [
  { code: "CI / AP", name: "Course Inventory, Academic Programs", what: "What the institution offers", confirm: true },
  { code: "SE", name: "Student Entrance", what: "Who the student is, sent once", tab: "se" },
  { code: "SN", name: "Student Enrollment", what: "One record per student per term", tab: "sn" },
  { code: "CN", name: "Course Enrollment", what: "One record per student per course", confirm: true },
  { code: "DC", name: "Degree Certificate", what: "Degrees and certificates awarded", confirm: true },
];

export default function HeiView({ tab: tabParam, nav }: { tab?: string; nav?: number }) {
  const { data, error, loading } = useData<Hei>("hei.json");
  const [tab, setTab] = useState<Tab>(() => asTab(tabParam));
  // A deep link (#/view/hei?tab=se) or a Data Flow box selects its sub-tab.
  useEffect(() => {
    if (tabParam) setTab(asTab(tabParam));
  }, [tabParam, nav]);
  const [snText, setSnText] = useState<string | null>(null);
  if (loading) return <Loading what="the HEI files" />;
  if (error || !data) return <LoadError what="hei.json" error={error ?? "empty"} />;

  const loadSn = async () => {
    const r = await fetch(dataUrl(data.sn.file));
    setSnText(await r.text());
  };
  const codeName = (field: string, code: string) => data.codes[field]?.[code] ?? code;

  return (
    <div className="page">
      <section className="tiles">
        <div className="tile" data-tip={HEI_HINTS.tiles.term}><div className="tile-label">Term</div><div className="tile-value small">{data.termLabel}</div><div className="tile-sub">HEI year {data.year}, term {data.term} · campus {data.campus}</div></div>
        <div className="tile" data-tip={HEI_HINTS.tiles.sn}><div className="tile-label">SN records</div><div className="tile-value">{fmtInt(data.sn.records)}</div><div className="tile-sub">of {fmtInt(data.sn.candidates)} candidates; {data.sn.rejected} held back</div></div>
        <div className="tile" data-tip={HEI_HINTS.tiles.se}><div className="tile-label">SE records</div><div className="tile-value">{fmtInt(data.se.records)}</div><div className="tile-sub">one per student in the SN file</div></div>
        <div className="tile" data-tip={HEI_HINTS.tiles.header}><div className="tile-label">Header record</div><div className="tile-value small mono">{data.sn.header}</div><div className="tile-sub">inst · file type · year · term · record count</div></div>
      </section>

      <section className="card wide hei-order">
        <h2 data-tip={HEI_HINTS.order.title}>Submission order: what must be loaded before what</h2>
        <ol className="hei-steps">
          {HEI_ORDER.map((s, i) => {
            const here = s.tab !== undefined;
            const body = (
              <>
                <span className="hei-step-n">{i + 1}</span>
                <span className="hei-step-code">{s.code}</span>
                <span className="hei-step-name">{s.name}</span>
                <span className="hei-step-what">{s.what}</span>
                <span className={"hei-step-tag " + (here ? "here" : "out")}>{here ? "Built in this sandbox" : "Not built here"}</span>
                {s.confirm && <span className="hei-step-tag confirm">Order to confirm</span>}
              </>
            );
            return (
              <li key={s.code} className={"hei-step" + (here ? " link" : "") + (s.tab === tab ? " active" : "")}>
                {here ? <button type="button" data-tip={HEI_HINTS.order.steps[s.code]} onClick={() => setTab(s.tab!)}>{body}</button> : <div data-tip={HEI_HINTS.order.steps[s.code]}>{body}</div>}
              </li>
            );
          })}
        </ol>
        <p className="card-note" data-tip={HEI_HINTS.order.loop}><b>For each file:</b> build it, load it, read the edit report, fix the errors at the source, reload, then certify.</p>
        <p className="card-note" data-tip={HEI_HINTS.order.inferred}><b>Partly inferred.</b> SE (Student Entrance) before the files that refer to a student is from the HEI file description. The rest of the order is read from which file refers to which, and deadlines are not shown. Check both against ODHE's HEI documentation.</p>
      </section>

      <div className="seg tabs-inline" role="tablist" aria-label="HEI files">
        <button type="button" role="tab" aria-selected={tab === "sn"} className={tab === "sn" ? "active" : ""} data-tip={HEI_HINTS.tabs.sn} onClick={() => setTab("sn")}>SN — Student Enrollment</button>
        <button type="button" role="tab" aria-selected={tab === "se"} className={tab === "se" ? "active" : ""} data-tip={HEI_HINTS.tabs.se} onClick={() => setTab("se")}>SE — Student Entrance</button>
        <button type="button" role="tab" aria-selected={tab === "codes"} className={tab === "codes" ? "active" : ""} data-tip={HEI_HINTS.tabs.codes} onClick={() => setTab("codes")}>Codes & edits</button>
      </div>

      {tab === "sn" && (
        <>
          <section className="card wide">
            <div className="card-head">
              <h2 data-tip={HEI_HINTS.cards.snFile}>{data.sn.file} — fixed-width, {data.sn.recordLength} characters per record</h2>
              <div className="btn-row">
                <a className="btn btn-zoom" href={dataUrl(data.sn.file)} download data-tip={HEI_HINTS.cards.downloadSn}>Download SN .txt</a>
                <a className="btn btn-suggest" href={dataUrl(data.rejectsFile)} download data-tip={HEI_HINTS.cards.rejectsCsv}>Held-back records .csv</a>
              </div>
            </div>
            <p className="card-note">
              ODHE's text-file rules: the first record is the header, every record is the same fixed length, most fields are
              left-justified, numeric fields are zero-filled, line ends are CRLF, and there is no hard return after the last record.
              Submitted once per student per term through the HEI Core Portal after the term's GPA capture date (30 days after term end).
            </p>
            <Ruler length={data.sn.recordLength} />
            <div className="fw-record header-record"><span className="fw-field" data-tip={HEI_HINTS.tiles.header}>{data.sn.header}</span></div>
            {data.sn.sample.map((rec, i) => <Record key={i} text={rec} layout={data.sn.layout} />)}
            <p className="card-note">First {data.sn.sample.length} records shown with each field shaded — hover a field for its name, columns and meaning. {snText == null
              ? <button type="button" className="copy-btn" onClick={loadSn}>Show the whole file</button>
              : <CopyButton text={snText} label="Copy whole file" />}</p>
            {snText != null && <pre className="filebox" aria-label="SN file">{snText}</pre>}
          </section>

          <section className="card wide">
            <h2 data-tip={HEI_HINTS.cards.layout}>Record layout</h2>
            <div className="table-scroll">
              <table className="site-table county-table">
                <thead><tr><th data-tip={HEI_HINTS.columns.cols}><span>Cols</span></th><th data-tip={HEI_HINTS.columns.field}><span>Field</span></th><th className="t-num" data-tip={HEI_HINTS.columns.len}><span>Len</span></th><th data-tip={HEI_HINTS.columns.type}><span>Type</span></th><th data-tip={HEI_HINTS.columns.just}><span>Just.</span></th><th data-tip={HEI_HINTS.columns.domain}><span>Valid codes / format</span></th></tr></thead>
                <tbody>
                  {data.sn.layout.map((f, i) => (
                    <tr key={f.name}><td className="mono"><span className="swatch" style={{ background: FIELD_COLORS[i % FIELD_COLORS.length] }} />{f.start}{f.length > 1 ? `–${f.end}` : ""}</td>
                      <td className="t-name" data-tip={HEI_HINTS.fields[f.name]}>{f.name.replace(/_H$/, " (hundredths)").replace(/_/g, " ").toLowerCase()}</td>
                      <td className="t-num">{f.length}</td><td>{f.kind === "A" ? "Alphabetic" : f.kind === "AN" ? "Alphanumeric" : "Numeric"}</td><td>{f.justify === "L" ? "left" : "right, zero-filled"}</td>
                      <td className="mono small">{f.domain ? f.domain.map((c) => `${c}`).join("  ") : f.kind === "N" ? "digits" : "free text"}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="grid-2">
            <section className="card"><h2 data-tip={HEI_HINTS.cards.byRank}>By student rank</h2><BarChart bars={data.sn.byRank.map((r) => ({ label: codeName("STUDENT_RANK", r.code), value: r.count }))} /></section>
            <section className="card"><h2 data-tip={HEI_HINTS.cards.byResidency}>By residency and subsidy</h2>
              <BarChart bars={[...data.sn.byResidency.map((r) => ({ label: codeName("RESIDENCY_STATUS", r.code), value: r.count })), ...data.sn.bySubsidy.map((r) => ({ label: codeName("SUBSIDY_ELIGIBILITY", r.code), value: r.count, color: "#ffb300" }))]} /></section>
          </div>

          {data.sn.rejects.length > 0 && (
            <section className="card wide">
              <h2 data-tip={HEI_HINTS.cards.rejects}>Records held back by the pre-submission edits ({data.sn.rejects.length})</h2>
              <p className="card-note">ODHE rejects a whole file on an error, so the exporter keeps these out of the submission and lists them for the Registrar to fix at the source. The header's record count reflects the file as sent.</p>
              <div className="table-scroll"><table className="site-table county-table"><thead><tr><th data-tip={HEI_HINTS.columns.rejectId}><span>Student identifier</span></th><th data-tip={HEI_HINTS.columns.rejectProblem}><span>Problem</span></th><th data-tip={HEI_HINTS.columns.rejectRank}><span>Rank</span></th><th data-tip={HEI_HINTS.columns.rejectHours}><span>GPA hrs</span></th><th data-tip={HEI_HINTS.columns.rejectPoints}><span>Quality pts</span></th><th data-tip={HEI_HINTS.columns.rejectProgram}><span>Program</span></th></tr></thead>
                <tbody>{data.sn.rejects.map((r) => <tr key={r.STUDENT_IDENTIFIER}><td className="mono">{r.STUDENT_IDENTIFIER}</td><td>{r.problems.join("; ")}</td><td className="mono">{r.record.STUDENT_RANK}</td><td className="t-num">{r.record.CUM_GPA_CREDIT_HOURS_H}</td><td className="t-num">{r.record.CUM_GPA_QUALITY_POINTS_H}</td><td className="mono">{r.record.ACADEMIC_PROGRAM_CODE}</td></tr>)}</tbody></table></div>
            </section>
          )}
        </>
      )}

      {tab === "se" && (
        <>
          <section className="card wide">
            <div className="card-head">
              <h2 data-tip={HEI_HINTS.cards.seFile}>{data.se.file} — HEI's CSV form</h2>
              <div className="btn-row"><a className="btn btn-zoom" href={dataUrl(data.se.file)} download data-tip={HEI_HINTS.cards.downloadSe}>Download SE .csv</a></div>
            </div>
            <p className="card-note">
              The Student Entrance file is a one-time demographic record per student per admission area (HGH high school,
              UND undergraduate, GRD graduate, NDG non-degree graduate, PRO professional) and must be loaded before the SN,
              CN and DC files that reference the student. HEI accepts either fixed-width text or a CSV with column names in the
              first row; the sandbox writes the CSV form because the SE fixed positions beyond column 34 could not be verified
              against the published ODHE layout (see Codes &amp; edits).
            </p>
            <div className="table-scroll">
              <table className="site-table county-table small">
                <thead><tr>{data.se.columns.map((c) => <th key={c} data-tip={HEI_HINTS.fields[c]}><span>{c.replace(/_/g, " ").toLowerCase()}</span></th>)}</tr></thead>
                <tbody>{data.se.sample.map((row, i) => <tr key={i}>{row.map((v, j) => <td key={j} className="mono">{String(v)}</td>)}</tr>)}</tbody>
              </table>
            </div>
            <p className="card-note">First {data.se.sample.length} of {fmtInt(data.se.records)} records. Date of birth is MMDDYYYY; race is one Y/N column per category with a separate Hispanic/Latino indicator, which is how both HEI and IPEDS collect it.</p>
          </section>
          <section className="card"><h2 data-tip={HEI_HINTS.cards.byArea}>By admission area</h2><BarChart bars={data.se.byAdmissionArea.map((r) => ({ label: { HGH: "High school (HGH)", UND: "Undergraduate (UND)", GRD: "Graduate (GRD)", NDG: "Non-degree graduate (NDG)", PRO: "Professional (PRO)" }[r.code] ?? r.code, value: r.count }))} /></section>
        </>
      )}

      {tab === "codes" && (
        <section className="card wide prose">
          <h2 data-tip={HEI_HINTS.cards.codes}>Code tables used in the SN file</h2>
          <p>HEI validates every coded field against its verification tables and rejects the file on an error. These are the codes the sandbox emits, with which ones are documented by ODHE and which are the sandbox's own labelled assumptions.</p>
          {Object.entries(data.codes).map(([field, codes]) => (
            <div key={field} className="code-block">
              <h3 data-tip={HEI_HINTS.fields[field]}>{field.replace(/_/g, " ")}</h3>
              <table className="site-table county-table small"><tbody>
                {Object.entries(codes).filter(([k]) => k !== "_note").map(([k, v]) => <tr key={k}><td className="mono">{k}</td><td>{v}</td></tr>)}
              </tbody></table>
              {codes._note && <p className="fineprint">{codes._note}</p>}
            </div>
          ))}
          <h3 data-tip={HEI_HINTS.cards.edits}>Edits applied before the file is written</h3>
          <p>Field width and type for every column; code domain for every coded field; cumulative GPA quality points ÷ GPA hours must be a real GPA (no points without hours, nothing above 4.000); every SN student must have an SE record; rank must agree with the admission area. The full list with results is on the Edit Checks tab.</p>
          <h3 data-tip={HEI_HINTS.cards.more}>What a real submission would add</h3>
          <p>The Course Enrollment (CN) file for every registration, the Academic Programs (AP) inventory the program codes must match, the Degree/Certificate (DC) file at year end, and reconciliation of the subsidy-eligible headcount to the SSI (State Share of Instruction) funding model.</p>
        </section>
      )}
    </div>
  );
}
