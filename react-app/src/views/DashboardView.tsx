import { useMemo } from "react";
import BarChart from "../components/BarChart";
import TrendChart from "../components/TrendChart";
import { Loading, LoadError } from "../components/Panels";
import { useData } from "../hooks/useData";
import { AWARD_LABEL, CLASS_LABEL, fmtInt, fmtNum, fmtPct, METHOD_LABEL, POP_LABEL, RACE_SHORT, RES_LABEL, TERM_LABEL } from "../lib/format";
import type { Dashboard } from "../types/data";

const TERMS = ["202430", "202510", "202520", "202530", "202610"];
const FALL = "202530";
const UG = "#5bc4f5";
const GR = "#ffb300";

export function useDashboardCsv(): { header: string[]; rows: (string | number)[][] } | null {
  const { data } = useData<Dashboard>("dashboard.json");
  return useMemo(() => {
    if (!data) return null;
    return {
      header: ["Program", "Description", "College", "Level", "Degree", "CIP", "Fall 2024", "Fall 2025", "Fall 2025 FT", "Avg cumulative GPA F25"],
      rows: data.byProgram.map((p) => [p.PROGRAM, p.PROGRAM_DESC, p.COLLEGE, p.STUDENT_LEVEL, p.DEGREE, p.CIP, p.FALL_2024, p.FALL_2025, p.FALL_2025_FT, p.GPA_F25 ?? ""]),
    };
  }, [data]);
}

export default function DashboardView() {
  const { data, error, loading } = useData<Dashboard>("dashboard.json");
  if (loading) return <Loading what="the dashboard" />;
  if (error || !data) return <LoadError what="dashboard.json" error={error ?? "empty"} />;

  const hc = (term: string, level?: string, ts?: string) =>
    data.headcount.filter((r) => r.ACADEMIC_PERIOD === term && (!level || r.STUDENT_LEVEL === level) && (!ts || r.CURRENT_TIME_STATUS === ts));
  const sum = (rows: { N: number }[]) => rows.reduce((a, r) => a + r.N, 0);
  const fte = (term: string) => data.headcount.filter((r) => r.ACADEMIC_PERIOD === term).reduce((a, r) => a + r.FTE, 0);
  const fallTotal = sum(hc(FALL));
  const fallUG = sum(hc(FALL, "UG"));
  const fallGR = sum(hc(FALL, "GR"));
  const fallFT = sum(hc(FALL, undefined, "FT"));
  const prevFall = sum(hc("202430"));
  const fallTerm = data.terms.find((t) => t.ACADEMIC_PERIOD === FALL);

  const collegeBars = (() => {
    const acc = new Map<string, { label: string; ug: number; gr: number }>();
    for (const r of data.byCollege.filter((x) => x.ACADEMIC_PERIOD === FALL)) {
      const e = acc.get(r.COLLEGE) ?? { label: r.COLLEGE_DESC, ug: 0, gr: 0 };
      if (r.STUDENT_LEVEL === "GR") e.gr += r.N; else e.ug += r.N;
      acc.set(r.COLLEGE, e);
    }
    return [...acc.values()].map((e) => ({ label: e.label.replace("College of ", ""), value: e.ug + e.gr, hint: `${e.label}: ${fmtInt(e.ug)} UG, ${fmtInt(e.gr)} GR` }))
      .sort((a, b) => b.value - a.value);
  })();

  const popBars = data.population.filter((r) => r.ACADEMIC_PERIOD === FALL).map((r) => ({ label: POP_LABEL[r.STUDENT_POPULATION] ?? r.STUDENT_POPULATION, value: r.N })).sort((a, b) => b.value - a.value);
  const resBars = data.residency.filter((r) => r.ACADEMIC_PERIOD === FALL).map((r) => ({ label: RES_LABEL[r.RESIDENCY] ?? r.RESIDENCY, value: r.N })).sort((a, b) => b.value - a.value);
  const classBars = data.classification.filter((r) => r.ACADEMIC_PERIOD === FALL && r.STUDENT_CLASSIFICATION !== "XX")
    .map((r) => ({ label: CLASS_LABEL[r.STUDENT_CLASSIFICATION] ?? r.STUDENT_CLASSIFICATION, value: r.N }));
  const order = ["Freshman", "Sophomore", "Junior", "Senior", "Master's", "Doctoral", "High school", "Non-degree"];
  classBars.sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));

  const raceBars = (() => {
    const acc = new Map<number, number>();
    for (const r of data.demographics.filter((x) => x.ACADEMIC_PERIOD === FALL && x.RACE != null && x.RACE >= 1 && x.RACE <= 9)) acc.set(r.RACE as number, (acc.get(r.RACE as number) ?? 0) + r.N);
    return [...acc.entries()].map(([k, v]) => ({ label: RACE_SHORT[k], value: v })).sort((a, b) => b.value - a.value);
  })();
  const genderCounts = (() => {
    const acc: Record<string, number> = {};
    for (const r of data.demographics.filter((x) => x.ACADEMIC_PERIOD === FALL)) acc[r.GENDER] = (acc[r.GENDER] ?? 0) + r.N;
    return acc;
  })();
  const de = data.distanceEd.find((r) => r.ACADEMIC_PERIOD === FALL);
  const sectionsFall = data.sections.filter((s) => s.ACADEMIC_PERIOD === FALL);
  const sectionBars = Object.entries(sectionsFall.reduce<Record<string, number>>((a, s) => { a[s.INSTRUCTION_METHOD] = (a[s.INSTRUCTION_METHOD] ?? 0) + s.SECTIONS; return a; }, {}))
    .map(([k, v]) => ({ label: METHOD_LABEL[k] ?? k, value: v })).sort((a, b) => b.value - a.value);
  const awardBars = Object.entries(data.awards.reduce<Record<string, number>>((a, r) => { a[r.AWARD_CATEGORY] = (a[r.AWARD_CATEGORY] ?? 0) + r.N; return a; }, {}))
    .map(([k, v]) => ({ label: AWARD_LABEL[k] ?? k, value: v })).sort((a, b) => b.value - a.value);
  const countyBars = data.counties.slice(0, 10).map((c) => ({ label: `${c.COUNTY}, ${c.STATE_PROVINCE}`, value: c.N }));
  const topPrograms = data.byProgram.filter((p) => p.FALL_2025 > 0).slice(0, 12);

  return (
    <div className="page">
      <section className="tiles">
        <div className="tile"><div className="tile-label">Fall 2025 census headcount</div><div className="tile-value">{fmtInt(fallTotal)}</div>
          <div className="tile-sub">{fmtInt(fallUG)} undergraduate · {fmtInt(fallGR)} graduate</div></div>
        <div className="tile"><div className="tile-label">Change from Fall 2024</div>
          <div className="tile-value">{prevFall ? `${fallTotal >= prevFall ? "+" : ""}${fmtPct(fallTotal - prevFall, prevFall)}` : "—"}</div>
          <div className="tile-sub">{fmtInt(prevFall)} → {fmtInt(fallTotal)}</div></div>
        <div className="tile"><div className="tile-label">Fall 2025 FTE</div><div className="tile-value">{fmtNum(fte(FALL), 0)}</div>
          <div className="tile-sub">UG credits ÷ 12, GR credits ÷ 9</div></div>
        <div className="tile"><div className="tile-label">Full-time share</div><div className="tile-value">{fmtPct(fallFT, fallTotal)}</div>
          <div className="tile-sub">{fmtInt(fallFT)} of {fmtInt(fallTotal)} at census</div></div>
        <div className="tile"><div className="tile-label">First-year retention</div><div className="tile-value">{fmtPct(data.retention.RETAINED, data.retention.COHORT)}</div>
          <div className="tile-sub">FT first-time Fall 2024 cohort of {fmtInt(data.retention.COHORT)} enrolled Fall 2025</div></div>
        <div className="tile"><div className="tile-label">Census snapshot</div><div className="tile-value small">{fallTerm?.CENSUS_DATE ?? "—"}</div>
          <div className="tile-sub">{fallTerm?.FROZEN_IND === "Y" ? `Frozen ${fallTerm.FROZEN_AT?.slice(0, 10)} by ir_batch` : "Not frozen"}</div></div>
      </section>

      <section className="card wide">
        <h2>Census headcount by term</h2>
        <TrendChart
          categories={TERMS.map((t) => TERM_LABEL[t])}
          series={[
            { name: "Undergraduate", color: UG, values: TERMS.map((t) => sum(hc(t, "UG"))) },
            { name: "Graduate", color: GR, values: TERMS.map((t) => sum(hc(t, "GR"))) },
          ]}
          title="Headcount by term and level"
        />
        <p className="card-note">Students are counted once per term at the census date (14th day). Spring 2026 is in progress and not yet frozen.</p>
      </section>

      <div className="grid-2">
        <section className="card"><h2>Fall 2025 by college</h2><BarChart bars={collegeBars} title="Headcount by college" /></section>
        <section className="card"><h2>Fall 2025 by classification</h2><BarChart bars={classBars} title="Headcount by classification" /></section>
        <section className="card"><h2>Fall 2025 by entry population</h2><BarChart bars={popBars} title="Headcount by population" />
          <p className="card-note">IPEDS lines come from this split: first-time and transfer-in are reported separately from continuing students.</p></section>
        <section className="card"><h2>Fall 2025 race / ethnicity (IPEDS rollup)</h2><BarChart bars={raceBars} title="Headcount by IPEDS race/ethnicity" />
          <p className="card-note">Men {fmtInt(genderCounts.M ?? 0)} · Women {fmtInt(genderCounts.F ?? 0)} · Sex unknown {fmtInt(genderCounts.N ?? 0)}</p></section>
        <section className="card"><h2>Fall 2025 residency</h2><BarChart bars={resBars} title="Headcount by residency" /></section>
        <section className="card"><h2>Fall 2025 home county (top 10)</h2><BarChart bars={countyBars} title="Headcount by county" /></section>
        <section className="card"><h2>Fall 2025 distance education</h2>
          <BarChart bars={[{ label: "No online courses", value: de?.NONE_ ?? 0 }, { label: "Some online", value: de?.SOME ?? 0 }, { label: "Exclusively online", value: de?.EXCLUSIVE ?? 0 }]} title="Distance education" />
          <p className="card-note">Sections offered in Fall 2025 by method: {sectionBars.map((b) => `${b.label} ${fmtInt(b.value)}`).join(" · ")}</p></section>
        <section className="card"><h2>Awards conferred, Fall 2024 – Spring 2026</h2><BarChart bars={awardBars} title="Awards by level" /></section>
      </div>

      <section className="card wide">
        <h2>Largest programs, Fall 2025</h2>
        <div className="table-scroll">
          <table className="site-table county-table">
            <thead><tr><th><span>Program</span></th><th><span>College</span></th><th><span>Degree</span></th><th><span>CIP</span></th>
              <th className="t-num"><span>Fall 2024</span></th><th className="t-num"><span>Fall 2025</span></th><th className="t-num"><span>Full-time</span></th><th className="t-num"><span>Avg GPA</span></th></tr></thead>
            <tbody>
              {topPrograms.map((p) => (
                <tr key={p.PROGRAM}><td className="t-name">{p.PROGRAM_DESC}</td><td>{p.COLLEGE}</td><td>{p.DEGREE}</td><td className="mono">{p.CIP}</td>
                  <td className="t-num">{fmtInt(p.FALL_2024)}</td><td className="t-num">{fmtInt(p.FALL_2025)}</td><td className="t-num">{fmtPct(p.FALL_2025_FT, p.FALL_2025, 0)}</td><td className="t-num">{p.GPA_F25 == null ? "—" : p.GPA_F25.toFixed(2)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="card-note">All {data.byProgram.length} programs are in the CSV export (menu → Tools → Download this view as CSV).</p>
      </section>
    </div>
  );
}
