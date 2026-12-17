import { Fragment } from "react";
import type { AppView } from "../components/MainMenu";
import { useData } from "../hooks/useData";
import { fmtInt } from "../lib/format";
import { FLOW_HINTS, FLOW_URLS } from "../data/hints";
import YearCalendar from "../components/YearCalendar";
import type { Dashboard, E12, Hei, Validation } from "../types/data";

/**
 * Data Flow: where the records come from, each process that reshapes them, and
 * where the results go. One SVG, read left to right. Every box carries a hover
 * explanation (data/hints.ts); most boxes link to the view or script they stand
 * for. Dashed boxes are outside the sandbox.
 */
type Kind = "source" | "process" | "output" | "dest" | "held" | "outside";
interface Node { id: string; col: number; y: number; h?: number; kind: Kind; title: string; sub: string; to?: [AppView, string?] }

const W = 140;
const H = 64;
const STEP = 160;
const X0 = 10;
const colX = (c: number) => X0 + c * STEP;
/** Lane tops: dashboards, IPEDS, HEI; the shared trunk sits between the two submission lanes. */
const DASH = 44, IPEDS = 164, HEI = 284, TRUNK = 224, HELD = 404;

const STAGES: [string, string][] = [
  ["source", "Source"], ["store", "Store"], ["prepare", "Prepare"], ["shape", "Shape"],
  ["check", "Check"], ["write", "Write"], ["submit", "Submit"], ["after", "After"],
];

/** Elbow connector between two points: out, across, in. */
const elbow = (x1: number, y1: number, x2: number, y2: number) => {
  const mid = x1 + (x2 - x1) / 2;
  return y1 === y2 ? `M${x1} ${y1} L${x2} ${y2}` : `M${x1} ${y1} L${mid} ${y1} L${mid} ${y2} L${x2} ${y2}`;
};

/**
 * One connector. The visible line is thin, so a wide invisible copy of the
 * same path sits on top to catch the pointer and carry the hover text: what
 * moves along the arrow, and in which format. data-tip-at="pointer" keeps the
 * tip beside the cursor, since a long elbow has a large bounding box. An arrow
 * that refers to a web site (FLOW_URLS) shows its address and opens it on click.
 */
const openSite = (url: string) => window.open(url, "_blank", "noopener,noreferrer");

function Edge({ id, d, kind }: { id: string; d: string; kind?: "dashed" | "return" }) {
  const url = FLOW_URLS[id];
  return (
    <g
      className={"flow-edge" + (url ? " link" : "")}
      data-tip={FLOW_HINTS.links[id]}
      data-tip-at="pointer"
      data-tip-url={url}
      onClick={url ? () => openSite(url) : undefined}
    >
      <path className={"flow-link" + (kind ? ` ${kind}` : "")} d={d} markerEnd="url(#flow-arrow)" />
      <path className="flow-hit" d={d} />
    </g>
  );
}

/**
 * A box's hover, in sections: what it is, how the sandbox stands in for it,
 * when it happens, and what a click opens. The text is one paragraph in
 * hints.ts; sentences are routed to a section by how they begin.
 */
function nodeTip(id: string): string {
  const what: string[] = [], here: string[] = [], click: string[] = [];
  for (const s of (FLOW_HINTS.nodes[id] ?? "").split(/(?<=\.)\s+(?=[A-Z])/)) {
    if (/^Click /.test(s)) click.push(s);
    else if (/^(In (this|the) sandbox|The sandbox|Outside the sandbox)/.test(s)) here.push(s);
    else what.push(s);
  }
  const sec = (label: string, body: string) => (body ? `\n\u00a7${label}\n${body}` : "");
  return what.join(" ") + sec("In this sandbox", here.join(" ").replace(/^Outside the sandbox\.\s*/, "Not part of the sandbox. ")) + sec("When", FLOW_HINTS.when[id] ?? "") + sec("Click", click.join(" "));
}

export default function FlowView({ onGo }: { onGo: (v: AppView, query?: string) => void }) {
  const dash = useData<Dashboard>("dashboard.json").data;
  const val = useData<Validation>("validation.json").data;
  const e12 = useData<E12>("e12.json").data;
  const hei = useData<Hei>("hei.json").data;

  const nodes: Node[] = [
    { id: "banner", col: 0, y: TRUNK, kind: "source", title: "Banner", sub: "Student system" },
    { id: "ods", col: 1, y: TRUNK, kind: "source", title: "Data store (ODS)", sub: dash ? `${fmtInt(dash.tableCounts.PERSON_DETAIL)} people` : "Reporting tables", to: ["dictionary"] },
    { id: "derive", col: 2, y: TRUNK, kind: "process", title: "Derivations", sub: "Census, race, GPA", to: ["sql", "file=010_derive.sql"] },
    { id: "dashQueries", col: 3, y: DASH, kind: "process", title: "Dashboard queries", sub: "Headcount, FTE, mix", to: ["dashboard"] },
    { id: "ipedsViews", col: 3, y: IPEDS, kind: "process", title: "IPEDS survey views", sub: e12 ? `${fmtInt(e12.unduplicatedHeadcount)} students` : "One row per student", to: ["sql", "file=020_ipeds_e12_views.sql"] },
    { id: "heiViews", col: 3, y: HEI, kind: "process", title: "HEI file views", sub: hei ? `${fmtInt(hei.sn.candidates)} candidates` : "SN and SE fields", to: ["sql", "file=030_hei_views.sql"] },
    { id: "dashboards", col: 4, y: DASH, kind: "dest", title: "Campus dashboards", sub: "Internal reporting", to: ["dashboard"] },
    { id: "checks", col: 4, y: IPEDS, h: HEI + H - IPEDS, kind: "process", title: "Edit checks", sub: val ? `${val.summary.checks} rules, ${val.summary.errors} failing` : "Errors stop a row", to: ["validation"] },
    { id: "kvFile", col: 5, y: IPEDS, kind: "output", title: "Key-value file", sub: e12 ? `${fmtInt(e12.lineCount)} lines` : "IPEDS upload", to: ["ipeds", "tab=file"] },
    { id: "heiFiles", col: 5, y: HEI, kind: "output", title: "SN and SE files", sub: hei ? `${fmtInt(hei.sn.records)} records each` : "Fixed-width, CSV", to: ["hei", "tab=sn"] },
    { id: "nces", col: 6, y: IPEDS, kind: "dest", title: "NCES IPEDS", sub: "Collection System" },
    { id: "portal", col: 6, y: HEI, kind: "dest", title: "Ohio HEI portal", sub: "ODHE, SE then SN" },
    { id: "published", col: 7, y: IPEDS, kind: "outside", title: "Published data", sub: "Public IPEDS files" },
    { id: "state", col: 7, y: HEI, kind: "outside", title: "Reports, subsidy", sub: "ODHE, state funding" },
    { id: "held", col: 4, y: HELD, kind: "held", title: "Held-back rows", sub: "Fixed at the source", to: ["validation", "show=errors"] },
  ];
  const at = (id: string) => {
    const n = nodes.find((x) => x.id === id)!;
    const x = colX(n.col), h = n.h ?? H;
    return { l: x, r: x + W, t: n.y, b: n.y + h, cx: x + W / 2, cy: n.y + h / 2 };
  };
  const mid = (y: number) => y + H / 2;

  /** Forward connectors: [from, to, y at the source edge, y at the target edge]. */
  const links: [string, string, number, number][] = [
    ["banner", "ods", mid(TRUNK), mid(TRUNK)],
    ["ods", "derive", mid(TRUNK), mid(TRUNK)],
    ["derive", "dashQueries", mid(TRUNK), mid(DASH)],
    ["derive", "ipedsViews", mid(TRUNK), mid(IPEDS)],
    ["derive", "heiViews", mid(TRUNK), mid(HEI)],
    ["dashQueries", "dashboards", mid(DASH), mid(DASH)],
    ["ipedsViews", "checks", mid(IPEDS), mid(IPEDS)],
    ["heiViews", "checks", mid(HEI), mid(HEI)],
    ["checks", "kvFile", mid(IPEDS), mid(IPEDS)],
    ["checks", "heiFiles", mid(HEI), mid(HEI)],
    ["kvFile", "nces", mid(IPEDS), mid(IPEDS)],
    ["heiFiles", "portal", mid(HEI), mid(HEI)],
  ];
  const after: [string, string, number][] = [["nces", "published", mid(IPEDS)], ["portal", "state", mid(HEI)]];

  const checks = at("checks"), heldBox = at("held"), banner = at("banner");

  return (
    <div className="page">
      <section className="card wide">
        <h2 data-tip={FLOW_HINTS.card}>Where the data comes from, what happens to it, and where it goes</h2>
        <div className="table-scroll">
          <svg className="flow" viewBox="0 0 1280 484" role="img" aria-label="Data flow from Banner through the data store, derivations, survey views, edit checks and files to IPEDS, Ohio HEI and campus dashboards">
            <defs>
              <marker id="flow-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto">
                <path d="M2 1L8 5L2 9" fill="none" stroke="context-stroke" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </marker>
            </defs>

            {STAGES.map(([id, label], i) => (
              <text key={id} x={colX(i) + W / 2} y={18} textAnchor="middle" className="flow-stage" data-tip={FLOW_HINTS.stages[id]}>{label}</text>
            ))}

            {links.map(([a, b, y1, y2]) => (
              <Edge key={a + b} id={`${a}>${b}`} d={elbow(at(a).r, y1, at(b).l - 3, y2)} />
            ))}
            {after.map(([a, b, y]) => (
              <Edge key={a + b} id={`${a}>${b}`} kind="dashed" d={elbow(at(a).r, y, at(b).l - 3, y)} />
            ))}
            {/* The return path: failed rows drop out, are fixed at the source, and flow through again. */}
            <Edge id="checks>held" kind="return" d={`M${checks.cx} ${checks.b} L${heldBox.cx} ${heldBox.t - 3}`} />
            <Edge id="held>banner" kind="return" d={`M${heldBox.l} ${heldBox.cy} L${banner.cx} ${heldBox.cy} L${banner.cx} ${banner.b + 3}`} />
            <text x={(banner.cx + heldBox.l) / 2} y={heldBox.cy - 8} textAnchor="middle" className="flow-note">corrected in the source system, then run again</text>

            {nodes.map((n) => {
              const b = at(n.id);
              const url = FLOW_URLS[n.id];
              const go = n.to ? () => onGo(n.to![0], n.to![1]) : url ? () => openSite(url) : undefined;
              return (
                <g
                  key={n.id}
                  className={`flow-node ${n.kind}` + (go ? " link" : "")}
                  data-tip={nodeTip(n.id)}
                  data-tip-url={url}
                  data-tip-go={n.to ? `#/view/${n.to[0]}${n.to[1] ? `?${n.to[1]}` : ""}` : undefined}
                  role={go ? "link" : undefined}
                  tabIndex={go ? 0 : undefined}
                  aria-label={go ? `${n.title}: ${n.sub}` : undefined}
                  onClick={go}
                  onKeyDown={go ? (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } } : undefined}
                >
                  <rect x={b.l} y={b.t} width={W} height={b.b - b.t} rx={8} />
                  <text x={b.cx} y={b.cy - 8} textAnchor="middle" dominantBaseline="central" className="flow-title">{n.title}</text>
                  <text x={b.cx} y={b.cy + 11} textAnchor="middle" dominantBaseline="central" className="flow-sub">{n.sub}</text>
                </g>
              );
            })}
          </svg>
        </div>
        <p className="card-note">
          Hover a box for what happens there and when (the panel stays open while you move the pointer into it, so you can select its text or use its link), or an arrow for what moves along it and in which format. Most boxes are links: click one to open the table, script, file or tab it stands for.
          A box or arrow that refers to a web site shows its address in the hover text: click the address, or the box or arrow itself, to open the site in a new tab.
          Dashed boxes are outside the sandbox, and nothing is actually submitted: the pipeline stops at the files.
        </p>
        <div className="flow-legend">
          {([["source", "Source data"], ["process", "Process"], ["output", "File produced"], ["dest", "Where it goes"], ["held", "Sent back for correction"], ["outside", "Outside the sandbox"]] as const).map(([k, label]) => (
            <Fragment key={k}><span className={`flow-key ${k}`} aria-hidden="true" /><span>{label}</span></Fragment>
          ))}
        </div>
      </section>
      <section className="card wide">
        <h2 data-tip={FLOW_HINTS.calendar}>The year in the data flow: August 2026 to July 2027</h2>
        <YearCalendar />
        <p className="card-note">
          One lane for each part of the diagram above. Hover a bar or a diamond for what the work is, when it happens and where the date comes from; the panel stays open so you can select its text. Solid marks are from a published schedule.
          Dashed marks are inferred from general practice, from last year's pattern or from one Ohio institution's schedule, and each says which.
        </p>
      </section>
    </div>
  );
}
