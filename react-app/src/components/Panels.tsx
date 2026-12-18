import { useEffect, useState, type ReactNode } from "react";
import { UPDATE_RECIPIENT_EMAIL } from "../config/contact";

/** Non-modal help pane sliding in at the right edge (fleet convention). */
export function HelpPane({ open, onClose, children, title = "Help" }: { open: boolean; onClose: () => void; children: ReactNode; title?: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  return (
    <aside className={"help-pane" + (open ? " open" : "")} aria-hidden={!open} aria-label={title}>
      <div className="help-head">
        <h2>{title}</h2>
        <button type="button" className="detail-close" aria-label="Close help" onClick={onClose}>×</button>
      </div>
      <div className="help-body prose">{children}</div>
    </aside>
  );
}

export function HelpContent() {
  return (
    <>
      <h3>What this is</h3>
      <p>
        A working model of the reporting cycle an institutional-research office runs: data lands in Banner, the Operational
        Data Store (ODS) flattens it for reporting, the analyst extracts it with SQL, checks it, and files it with the federal
        government (IPEDS) and the state (Ohio HEI). Every number here is synthetic — a fictional university with a
        realistic shape — so the whole pipeline can be shown without a single real student record.
      </p>
      <h3>Hover for an explanation</h3>
      <p>
        Rest the pointer on a tab, a tile, a chart title, a bar or a table heading for a short plain-English
        explanation of what it shows and how it is calculated.
      </p>
      <h3>The tabs</h3>
      <p><b>Data Flow</b> — one diagram of the whole cycle: where the data comes from, each process that reshapes it, and where it is sent. Click a box to open what it stands for.</p>
      <p><b>Data Calendar</b> — the same work across the reporting year, August to July: one lane for each part of the diagram, with the IPEDS and Ohio HEI windows and today marked.</p>
      <p><b>Object Model</b> — what one row stands for in each table and view, and how they join. Hover a box or a line for the counts, the key test and the join written out; hover a table for its first rows.</p>
      <p><b>Dashboard</b> — census headcount, FTE, mix by college, population, residency, distance education, retention.</p>
      <p><b>IPEDS E12</b> — the 12-Month Enrollment survey built from the ODS: each Part's cells, the line definitions, and the key-value upload file exactly as IPEDS takes it.</p>
      <p><b>HEI</b> — the Ohio Student Enrollment (SN) fixed-width file with its header record and 59-column layout, the Student Entrance (SE) file, and the records the edits held back.</p>
      <p><b>Edit Checks</b> — twenty pre-submission rules across the ODS, IPEDS and HEI, with the rows each caught, and the planted defects they were expected to find.</p>
      <p><b>Dictionary</b> — every table and view in the ODS-shaped schema with its columns and row counts.</p>
      <p><b>SQL</b> — the schema, derivation and survey-view scripts themselves.</p>
      <h3>Browsing the data</h3>
      <p>
        The whole synthetic database can be loaded into this browser tab. On <b>Dictionary</b>, pick a table or view and
        choose "Load the database" to page through its rows. On <b>SQL</b>, the same button opens a query box. It is one
        2 MB download, nothing is sent anywhere, and a reload restores the original.
      </p>
      <h3>Reading the files</h3>
      <p>
        IPEDS key-value lines read <code>UNITID=…,SURVSECT=E1D,PART=A,LINE=1,RACE=2,SEX=1,COUNT=26</code>: one cell per line.
        HEI SN records are fixed width — use the column ruler on the HEI tab to read a record position by position.
      </p>
      <h3>Deep links</h3>
      <p>Each tab has its own address: <code>#/view/ipeds</code>, <code>#/view/hei</code>, and so on.</p>
    </>
  );
}

/** Centered modal (About). */
export function Dialog({ open, onClose, title, eyebrow, children }: { open: boolean; onClose: () => void; title: string; eyebrow?: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="detail-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="detail" role="dialog" aria-modal="true" aria-labelledby="dlg-title">
        <div className="detail-head">
          <div>
            {eyebrow && <div className="eyebrow">{eyebrow}</div>}
            <h2 id="dlg-title">{title}</h2>
          </div>
          <button type="button" className="detail-close" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <div className="detail-body">{children}</div>
      </div>
    </div>
  );
}

export function AboutContent() {
  const mail = `mailto:${UPDATE_RECIPIENT_EMAIL}?subject=${encodeURIComponent("IR Reporting Sandbox — suggestion")}`;
  return (
    <div className="prose">
      <div className="note">
        All data in this sandbox is synthetic. "Mahoning Valley State University" does not exist; IPEDS unit id 999999 is
        the test id; no real student, employee or institution is represented.
      </div>
      <h3>Why it exists</h3>
      <p>
        To give students and instructors a safe way to see how institutional reporting works. It is the companion to the
        self-guided course <a href="https://mikecostarella.github.io/CS_IntroToHEI_IPEDS/" target="_blank" rel="noreferrer">Intro to HEI &amp; IPEDS</a>:
        the course teaches how to use the data that IPEDS and Ohio's HEI system publish, and this sandbox shows where that
        data comes from. It queries an ODS-shaped schema, produces the IPEDS and Ohio HEI submission files in their
        actual formats, runs the edit checks that keep a submission from bouncing, and turns the same data into dashboards.
      </p>
      <p>
        Because every record is synthetic, it can be used for teaching and for AI projects with no approval needed to
        handle student data. It is a teaching model, not a production reporting system: where a format or a code could
        not be verified against the published documentation, the app says so. Corrections are welcome.
      </p>
      <h3>What is real</h3>
      <p>
        The IPEDS key-value format and the 12-Month Enrollment Part/line/key structure; the ODHE HEI header record and
        the Student Enrollment (SN) 59-column layout; the names of the main Ellucian ODS views (GOVERNMENT_STUDENT,
        PERSON_DETAIL, ENROLLMENT, STUDENT_COURSE, ACADEMIC_OUTCOME) and of most columns kept from them; the IPEDS
        race/ethnicity rollup rules. Where ODHE's code tables could not be verified from the published documentation the
        sandbox says so in the HEI tab's code notes.
      </p>
      <h3>Known simplifications</h3>
      <p>
        The model is deliberately small. Checked against the column catalog of a production ODS, these are the places
        where it departs from a real reporting environment:
      </p>
      <ul>
        <li><b>Few columns.</b> Each view keeps a handful of columns; the real views carry from about 50 to more than 200.</li>
        <li><b>Stand-in reference tables.</b> ACADEMIC_PERIOD, PROGRAM, COURSE_SECTION and CENSUS_SNAPSHOT are sandbox names. A real ODS holds terms, programs of study and scheduled sections in other, much wider views.</li>
        <li><b>Census.</b> As in the ODS, the census population is marked by ENROLL_CENSUS_DATE1_IND on ENROLLMENT and GOVERNMENT_STUDENT. The census date and whether a term is frozen sit in CENSUS_SNAPSHOT, which stands in for the point-in-time copies an IR office reports from. A real ODS also carries a second census indicator and more than one FTE calculation.</li>
        <li><b>Convenience flags.</b> College Credit Plus, distance education, living arrangement, HEI admission area, subsidy eligibility, the five race flags and first generation sit directly on the student and person tables here. In a real warehouse they come from other views or from fields an institution defines for itself.</li>
        <li><b>Two HEI files.</b> Only Student Enrollment (SN) and Student Entrance (SE) are modelled, and SE carries a subset of its fields. An institution submits several more file types.</li>
      </ul>
      <p>These are being narrowed as the model is compared with real documentation; the change log records each step.</p>
      <h3>How it is built</h3>
      <p>
        Python (standard library only) generates a SQLite database from numbered, rerunnable scripts; the survey cells are
        SQL views; the exporters pad and validate the records; the React + TypeScript app reads the staged JSON. Source,
        scripts and SQL are in the GitHub repository.
      </p>
      <p><a className="btn btn-suggest" href={mail}>Suggest an edit</a></p>
      <p className="fineprint">Created by Mike Costarella. © 2026 Costarella Innovations, LLC. All rights reserved.</p>
    </div>
  );
}

/** Copy-to-clipboard button used on code and file views. */
export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="copy-btn"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1200);
        } catch {
          /* clipboard unavailable */
        }
      }}
    >
      {done ? "Copied" : label}
    </button>
  );
}

export function Loading({ what }: { what: string }) {
  return <div className="loading">Loading {what}…</div>;
}
export function LoadError({ what, error }: { what: string; error: string }) {
  return (
    <div className="loading error">
      Could not load {what} ({error}). Run <code>python tools/build-data.py</code> to stage the data files.
    </div>
  );
}
