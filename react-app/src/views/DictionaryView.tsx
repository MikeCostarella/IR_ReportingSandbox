import { useEffect, useMemo, useState } from "react";
import { Loading, LoadError } from "../components/Panels";
import { useData } from "../hooks/useData";
import { fmtInt } from "../lib/format";
import type { Dictionary } from "../types/data";
import { DICT_HINTS } from "../data/hints";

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

export default function DictionaryView({ object, nav }: { object?: string; nav?: number }) {
  const { data, error, loading } = useData<Dictionary>("dictionary.json");
  const [sel, setSel] = useState<string>(object ?? "GOVERNMENT_STUDENT");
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
        <div className="table-scroll">
          <table className="site-table county-table">
            <thead><tr><th data-tip={DICT_HINTS.column}><span>Column</span></th><th data-tip={DICT_HINTS.type}><span>Type</span></th><th data-tip={DICT_HINTS.key}><span>Key</span></th></tr></thead>
            <tbody>{obj.columns.map((c) => <tr key={c.name}><td className="mono">{c.name}</td><td>{c.type || "—"}</td><td>{c.pk ? "PK" : ""}{c.notnull && !c.pk ? "not null" : ""}</td></tr>)}</tbody>
          </table>
        </div>
        <p className="card-note">Column names follow the Ellucian ODS reporting views (GOVERNMENT_STUDENT, PERSON_DETAIL, ENROLLMENT, COURSE_SECTION, STUDENT_COURSE, ACADEMIC_OUTCOME) so a query written against this sandbox reads the same against a Banner ODS.</p>
      </section>
    </div>
  );
}
