import { HINTS } from "../data/hints";
import { useEffect, useRef, useState, type ReactNode } from "react";

export type AppView = "dashboard" | "ipeds" | "hei" | "validation" | "dictionary" | "sql" | "flow" | "calendar" | "model";

// Data Flow is first because it is the map for the other tabs, and it is
// the view the site opens on (HOME_VIEW in App.tsx).
export const VIEWS: { id: AppView; label: string; short: string }[] = [
  { id: "flow", label: "Data Flow", short: "Flow" },
  { id: "calendar", label: "Data Calendar", short: "Calendar" },
  { id: "model", label: "Object Model", short: "Model" },
  { id: "dashboard", label: "Enrollment Dashboard", short: "Dashboard" },
  { id: "ipeds", label: "IPEDS 12-Month Enrollment", short: "IPEDS E12" },
  { id: "hei", label: "Ohio HEI Files", short: "HEI" },
  { id: "validation", label: "Edit Checks", short: "Edit Checks" },
  { id: "dictionary", label: "Data Dictionary", short: "Dictionary" },
  { id: "sql", label: "SQL", short: "SQL" },
];

const GITHUB_REPO_URL = "https://github.com/MikeCostarella/IR_ReportingSandbox";
const MY_WEBSITE_URL = "https://mikecostarella.github.io/MyWebSite/";
const STATEHOUSE_HOME_URL = "https://mikecostarella.github.io/StatehouseHome/";
// The companion course: it teaches the consumer side of the data this sandbox produces.
const HEI_IPEDS_COURSE_URL = "https://mikecostarella.github.io/CS_IntroToHEI_IPEDS/";

// Statewide "State of Ohio" projects, surfaced as their own menu section.
const OHIO_PAGES: { label: string; url: string }[] = [
  { label: "Counties Hub", url: "https://mikecostarella.github.io/OhioCounties/" },
  { label: "Learning Institutions", url: "https://mikecostarella.github.io/OhioLearningInstitutions/" },
  { label: "Hospitals", url: "https://mikecostarella.github.io/OhioHospitals/" },
  { label: "State Vendors", url: "https://mikecostarella.github.io/OhioStateVendors/" },
  { label: "Liquor Permits", url: "https://mikecostarella.github.io/OhioLiquorPermits/" },
  { label: "Corrections", url: "https://mikecostarella.github.io/OhioCorrections/" },
].sort((a, b) => a.label.localeCompare(b.label));

// The other education apps in the fleet: the two higher-education apps built on
// the same federal data this sandbox reports into, and the two K-12 apps.
const EDUCATION_APPS: { label: string; url: string; hint: string }[] = [
  { label: "College Majors", url: "https://mikecostarella.github.io/OhioCollegeMajors/", hint: "Open College Majors: which majors can be earned where, built on federal IPEDS completions (new tab)" },
  { label: "Learning Institutions", url: "https://mikecostarella.github.io/OhioLearningInstitutions/", hint: "Open Learning Institutions: every Ohio college and university on a map, with its federal figures (new tab)" },
  { label: "School Districts", url: "https://mikecostarella.github.io/OhioSchoolDistricts/", hint: "Open School Districts: Ohio K-12 districts, with boundaries, report cards, spending and revenue (new tab)" },
  { label: "Schools", url: "https://mikecostarella.github.io/OhioSchools/", hint: "Open Schools: every Ohio K-12 school, public and private, with enrollment and ratings (new tab)" },
];

// The specifications the sandbox's file formats were built from.
const DATA_LINKS: { label: string; url: string }[] = [
  { label: "IPEDS survey materials & import specs", url: "https://surveys.nces.ed.gov/ipeds/public/survey-materials/index" },
  { label: "IPEDS 12-Month Enrollment overview", url: "https://nces.ed.gov/ipeds/use-the-data/survey-components/9/12-month-enrollment" },
  { label: "ODHE HEI system", url: "https://highered.ohio.gov/data-reports/hei-system" },
  { label: "HEI file documentation — SN file", url: "https://highered.ohio.gov/data-reports/hei-system/hei-file-doc/hei-enrollment/hei-sn" },
  { label: "HEI file documentation — SE file", url: "https://highered.ohio.gov/data-reports/hei-system/hei-file-doc/hei-enrollment/hei-se" },
  { label: "Ellucian ODS GOVERNMENT_STUDENT view", url: "https://reports.utoledo.edu/metadata/metadata92/GOVERNMENT_STUDENT_ODS_target.html" },
  { label: "Intro to HEI & IPEDS (course)", url: "https://mikecostarella.github.io/CS_IntroToHEI_IPEDS/" },
];

interface Props {
  view: AppView;
  onViewChange: (v: AppView) => void;
  onExportCsv: () => void;
  onDownloadFiles: () => void;
  onHelp: () => void;
  onAbout: () => void;
}

/**
 * Hamburger accordion menu (left of the title). Sections: View, Tools,
 * Data Sources, Education Apps, My Ohio Pages, and Links. Each section header is a
 * collapsible toggle; the collapsed set persists while the app is open.
 * Opens on click; closes on outside click / Escape.
 */
export default function MainMenu(p: Props) {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set(["Tools", "Data Sources", "Education Apps", "My Ohio Pages", "Links"]));
  const ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggleSection = (name: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });

  const act = (fn: () => void) => () => {
    fn();
    setOpen(false);
  };

  const Section = ({ title, children }: { title: string; children: ReactNode }) => {
    const isOpen = !collapsed.has(title);
    return (
      <>
        <button type="button" className="menu-section-label menu-section-toggle" aria-expanded={isOpen} onClick={() => toggleSection(title)}>
          <span>{title}</span>
          <span className="menu-chevron" aria-hidden="true">{isOpen ? "▾" : "▸"}</span>
        </button>
        {isOpen && children}
      </>
    );
  };

  const Radio = ({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) => (
    <button type="button" role="menuitemradio" aria-checked={on} className={`menu-item${on ? " active" : ""}`} onClick={onClick}>
      {label}
    </button>
  );

  const Ext = ({ label, url, hint }: { label: string; url: string; hint?: string }) => (
    <a role="menuitem" className="menu-item menu-link" href={url} target="_blank" rel="noreferrer" title={hint} onClick={() => setOpen(false)}>
      {label} &#8599;
    </a>
  );

  return (
    <div id="main-menu" ref={ref}>
      <button id="main-menu-btn" type="button" aria-label="Menu" aria-haspopup="true" aria-expanded={open} data-tip={open ? undefined : HINTS.masthead.menu} onClick={() => setOpen((o) => !o)}>
        <span className="menu-bars" aria-hidden="true"><span /><span /><span /></span>
      </button>

      {open && (
        <div id="main-menu-dropdown" role="menu">
          <Section title="View">
            {VIEWS.map((v) => (
              <Radio key={v.id} on={p.view === v.id} label={v.label} onClick={act(() => p.onViewChange(v.id))} />
            ))}
          </Section>

          <Section title="Tools">
            <button type="button" role="menuitem" className="menu-item" onClick={act(p.onDownloadFiles)}>Download submission files</button>
            <button type="button" role="menuitem" className="menu-item" onClick={act(p.onExportCsv)}>Download this view as CSV</button>
            <button type="button" role="menuitem" className="menu-item" onClick={act(p.onHelp)}>Help</button>
            <button type="button" role="menuitem" className="menu-item" onClick={act(p.onAbout)}>About the sandbox</button>
          </Section>

          <Section title="Data Sources">
            {DATA_LINKS.map((l) => <Ext key={l.url} label={l.label} url={l.url} />)}
          </Section>

          <Section title="Education Apps">
            {EDUCATION_APPS.map((a) => <Ext key={a.url} label={a.label} url={a.url} hint={a.hint} />)}
          </Section>

          <Section title="My Ohio Pages">
            {OHIO_PAGES.map((pg) => <Ext key={pg.url} label={pg.label} url={pg.url} />)}
          </Section>

          <Section title="Links">
            <Ext label="Course: Intro to HEI & IPEDS" url={HEI_IPEDS_COURSE_URL} />
            <Ext label="GitHub Actions" url={`${GITHUB_REPO_URL}/actions`} />
            <Ext label="GitHub Repository" url={GITHUB_REPO_URL} />
            <Ext label="MyWebSite" url={MY_WEBSITE_URL} />
            <Ext label="Statehouse Home" url={STATEHOUSE_HOME_URL} />
          </Section>
        </div>
      )}
    </div>
  );
}
