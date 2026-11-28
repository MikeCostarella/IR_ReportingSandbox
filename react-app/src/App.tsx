import { useCallback, useEffect, useState } from "react";
import MainMenu, { VIEWS, type AppView } from "./components/MainMenu";
import BuildStamp from "./components/BuildStamp";
import HoverTip from "./components/HoverTip";
import { AboutContent, Dialog, HelpContent, HelpPane } from "./components/Panels";
import DashboardView, { useDashboardCsv } from "./views/DashboardView";
import IpedsView, { useIpedsCsv } from "./views/IpedsView";
import HeiView, { useHeiCsv } from "./views/HeiView";
import ValidationView, { useValidationCsv } from "./views/ValidationView";
import DictionaryView, { useDictionaryCsv } from "./views/DictionaryView";
import SqlView from "./views/SqlView";
import { dataUrl, useData } from "./hooks/useData";
import { downloadCsv, toCsv } from "./lib/csv";
import { fmtInt } from "./lib/format";
import { HINTS } from "./data/hints";
import type { Dashboard, Manifest, Validation } from "./types/data";

const VIEW_IDS = new Set<string>(VIEWS.map((v) => v.id));

/** #/view/<id> deep links (fleet convention: every tab callable from the URL). */
function viewFromHash(): AppView {
  const m = /^#\/view\/([a-z]+)/.exec(window.location.hash);
  return m && VIEW_IDS.has(m[1]) ? (m[1] as AppView) : "dashboard";
}

export default function App() {
  const [view, setView] = useState<AppView>(() => viewFromHash());
  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const manifest = useData<Manifest>("manifest.json").data;
  const dash = useData<Dashboard>("dashboard.json").data;
  const validation = useData<Validation>("validation.json").data;

  useEffect(() => {
    const onHash = () => setView(viewFromHash());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const go = useCallback((v: AppView) => {
    setView(v);
    const h = `#/view/${v}`;
    if (window.location.hash !== h) window.history.pushState(null, "", h);
  }, []);

  const dashCsv = useDashboardCsv();
  const ipedsCsv = useIpedsCsv();
  const heiCsv = useHeiCsv();
  const valCsv = useValidationCsv();
  const dictCsv = useDictionaryCsv();

  const exportCsv = useCallback(() => {
    const pick = { dashboard: dashCsv, ipeds: ipedsCsv, hei: heiCsv, validation: valCsv, dictionary: dictCsv, sql: null }[view];
    if (!pick) return;
    downloadCsv(`IR_Sandbox_${view}.csv`, toCsv(pick.header, pick.rows));
  }, [view, dashCsv, ipedsCsv, heiCsv, valCsv, dictCsv]);

  const downloadFiles = useCallback(() => {
    if (!manifest) return;
    for (const name of [manifest.e12File, manifest.snFile, manifest.seFile]) {
      const a = document.createElement("a");
      a.href = dataUrl(name);
      a.download = name;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
  }, [manifest]);

  const fall = dash?.headcount.filter((r) => r.ACADEMIC_PERIOD === "202530").reduce((a, r) => a + r.N, 0) ?? 0;

  return (
    <div className="app">
      <header className="masthead">
        <div className="masthead-left">
          <MainMenu view={view} onViewChange={go} onExportCsv={exportCsv} onDownloadFiles={downloadFiles} onHelp={() => setHelpOpen(true)} onAbout={() => setAboutOpen(true)} />
          <div>
            <h1>IR Reporting Sandbox</h1>
            <div className="sub" data-tip={HINTS.masthead.pipeline}>Banner ODS → SQL → IPEDS & Ohio HEI files → edit checks → dashboards, on synthetic data</div>
          </div>
        </div>
        <div className="masthead-right">
          <button type="button" className="help-btn" aria-label="Help" data-tip={HINTS.masthead.help} onClick={() => setHelpOpen((o) => !o)}>?</button>
          <div className="credit">Created by: Mike Costarella</div>
        </div>
      </header>

      <div className="stats">
        <span data-tip={HINTS.stats.headcount}><b>{dash ? fmtInt(fall) : "…"}</b> Fall 2025 headcount</span>
        <span data-tip={HINTS.stats.people}><b>{dash ? fmtInt(dash.tableCounts.PERSON_DETAIL) : "…"}</b> synthetic people</span>
        <span data-tip={HINTS.stats.registrations}><b>{dash ? fmtInt(dash.tableCounts.STUDENT_COURSE) : "…"}</b> registrations</span>
        <span data-tip={HINTS.stats.checks}><b>{validation ? validation.summary.checks : "…"}</b> edit checks · <b>{validation ? validation.summary.errors : "…"}</b> failing</span>
        <span className="synthetic-badge" data-tip={HINTS.stats.synthetic}>Synthetic data — no real students</span>
      </div>

      <nav className="tabbar" role="tablist" aria-label="Views">
        {VIEWS.map((v) => (
          <button key={v.id} type="button" role="tab" aria-selected={view === v.id} className={view === v.id ? "active" : ""} data-tip={HINTS.tabs[v.id]} onClick={() => go(v.id)}>
            <span className="tab-long">{v.label}</span><span className="tab-short">{v.short}</span>
          </button>
        ))}
      </nav>

      <main className="body">
        {view === "dashboard" && <DashboardView />}
        {view === "ipeds" && <IpedsView />}
        {view === "hei" && <HeiView />}
        {view === "validation" && <ValidationView />}
        {view === "dictionary" && <DictionaryView />}
        {view === "sql" && <SqlView />}
      </main>

      <HelpPane open={helpOpen} onClose={() => setHelpOpen(false)}><HelpContent /></HelpPane>
      <Dialog open={aboutOpen} onClose={() => setAboutOpen(false)} title="About the IR Reporting Sandbox" eyebrow="Mahoning Valley State University (fictional) · IPEDS 999999 · HEI MVSU"><AboutContent /></Dialog>

      <BuildStamp dataBuilt={manifest?.built} />
      <HoverTip />
    </div>
  );
}
