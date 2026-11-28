import { useEffect, useState } from "react";
import { CopyButton, Loading, LoadError } from "../components/Panels";
import { useData } from "../hooks/useData";
import type { SqlCatalog } from "../types/data";
import { SQL_HINTS } from "../data/hints";

const BLURB: Record<string, string> = {
  "001_schema.sql": "The ODS-shaped tables, with the ODS view each one stands in for.",
  "010_derive.sql": "ETL derivations: the IPEDS race/ethnicity rollup, cumulative GPA from hours and points, distance-education flags from registrations.",
  "020_ipeds_e12_views.sql": "The 12-Month Enrollment survey as views: unduplicate, then aggregate into Parts A–E.",
  "030_hei_views.sql": "HEI SN and SE field values per student per term, with the documented column layout in the header comment.",
};

export default function SqlView({ file: fileParam, nav }: { file?: string; nav?: number }) {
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
      <section className="card dict-main">
        <div className="card-head"><h2 className="mono">{file.name}</h2><CopyButton text={file.text} label="Copy SQL" /></div>
        <p className="card-note">{BLURB[file.name] ?? ""}</p>
        <pre className="filebox sql">{file.text}</pre>
      </section>
    </div>
  );
}
