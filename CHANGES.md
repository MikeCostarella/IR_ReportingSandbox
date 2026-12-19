# Changes

## 2026-12-18 - Object Model row-label tips open under the label

- The hover on a grid row label (Tables, Views, Reference, Survey cells) is attached to the label
  text, not the whole cell, so the tip opens right under the words instead of below the row.
- A hint whose lead starts with a lower-case name also gets the title line.

## 2026-12-18 - Object Model hover panels easier to read

- The hover panels on the Object Model tab (table cards, diagram boxes and lines) use larger type
  (14px text, 13px sample rows, was 12.5 and 11.5), brighter text, an accent-coloured title,
  a stronger header row and striped sample rows.
- The small hover tips on every tab match them: 14px text, wider (440px), and a hint that opens
  with a lead such as "Tables: ..." shows that lead as an accent-coloured title line.

## 2026-12-18 - Object Model fits one window

- The diagram and the whole grid now fit a desktop window without scrolling (measured at 1932 x 965).
- Table cards are two lines: name with its column count, then the key. What a table holds moved
  into the card's hover panel, above its first rows.
- An object with more than two tables in a layer (Reference, Survey cells) has a row of its own
  under the grid, cards side by side, instead of a column five cards tall.
- "Why the grain matters" is a toggle in the first card's heading row; it opens under the diagram
  and carries the join-column note and the build line. The two instruction paragraphs became one
  line beside each heading; the longer text is in the heading hovers.

## 2026-12-18 - Data Calendar tab

- The yearly calendar moves off the Data Flow tab onto its own **Data Calendar**
  tab (`#/view/calendar`), second in the tab bar and the View menu, so the
  diagram and the calendar are each seen whole without scrolling. Each tab's
  note links to the other. New `react-app/src/views/CalendarView.tsx`; the
  calendar component and its dates are unchanged.

## 2026-12-18 - Education Apps menu section

- Main menu: a new **Education Apps** section, above My Ohio Pages, links to the
  fleet's other education apps (College Majors, Learning Institutions, School
  Districts, Schools). Each opens in a new tab and has hover text saying what
  the app is. The same section is in College Majors and Learning Institutions.

## 2026-12-08 - link preview

- `index.html` carries the link-preview tags (og:title, og:description, og:url, og:image, twitter:card),
  so a link shared on Facebook, LinkedIn or a messaging app shows a title, a sentence and a picture.
- `react-app/public/og-image.png` (1200x630) is drawn from the app's own data by
  `tools/make-og-image.py`: headcount by term, undergraduate and graduate, with the table counts; the picture says the university is fictional. Re-run it when the data changes (needs Pillow).

## 2026-12-02 — one College Credit Plus flag

- `GOVERNMENT_STUDENT.HIGH_SCHOOL_IND` and `DUAL_ENROLL_IND` are replaced by
  one `CCP_IND` (College Credit Plus, Ohio's dual-enrollment program). A
  production warehouse keeps such a flag in an institution-defined table;
  high-school status already comes from `STUDENT_CLASSIFICATION = 'HS'`.
- IPEDS Part F reads high school from the classification and "within a
  dual-enrollment program" from `CCP_IND`; the HEI SN special status `C`
  comes from `CCP_IND`.
- Check E12-04 is now "College Credit Plus students are high-school
  students", and planted defect 3 is a CCP flag on a student not classified
  high school. The Power BI export keeps its HighSchool and DualEnrolled
  columns, now built from the classification and `CCP_IND`.
- The database was rebuilt; every published count, file and check result is
  unchanged.

## 2026-12-02 — census indicator on ENROLLMENT

- `ENROLLMENT` gains `ENROLL_CENSUS_DATE1_IND`, which the ODS view carries
  alongside `GOVERNMENT_STUDENT`'s: Y when the student was enrolled in at least
  one course on the first census date. The database was rebuilt; every
  published count, file and check result is unchanged.
- Known simplifications (About and README): the Census item now says what
  matches the ODS and what `CENSUS_SNAPSHOT` stands in for.
- PWA: the database and the submission files are now fetched network-first,
  so a returning visitor gets a rebuilt database on the first load instead of
  the cached one; the cached copy is used only offline (or after 10 seconds
  with no answer).

## 2026-11-30 — first corrections from a real ODS catalog

- `STUDENT_COURSE.CREDIT_HOURS` is now `COURSE_CREDITS`, the name the ODS view
  uses. Schema, the IPEDS Part B view, check ODS-04, the Power BI export and
  the SQL preset follow. The database was rebuilt; every published count,
  file and check result is unchanged.
- About and README: a Known simplifications section lists where the model
  departs from a real reporting environment, and the What is real text no
  longer claims `COURSE_SECTION` as an Ellucian view name.
- The Data Dictionary footnote and the schema script's header make the same
  correction: five real view names, a few real columns each, the rest stand-ins.

## 2026-11-30 — Power BI star-schema export

- `tools/05_export_powerbi.py` exports the ODS as a de-identified star schema
  (`powerbi/data/*.csv`: three facts, five dimensions, the planted defects)
  and writes `powerbi/expected-values.md`, the SQL-computed numbers a report
  must reconcile to.
- `powerbi/measures.dax` holds the DAX (headcount, FTE, year-over-year,
  fall-to-fall retention, term GPA, DFW, fill rate, small-cell suppression);
  `powerbi/README.md` is the build guide: relationships, pages, a role-based
  security example and the reconciliation step.
- `tools/06_build_tmdl.py` writes `powerbi/model.tmdl`, the whole semantic
  model as a TMDL script (paste into TMDL view, Apply, Refresh), and
  `powerbi/MVSU_Enrollment.pbix` is the report built from it, reconciled to
  `expected-values.md`.

## 2026-11-30 — what each edit check means and how to deal with it

- Edit Checks: hovering a rule explains what it protects and the proper way
  to deal with a failure: who fixes it, where, and what not to do. The same
  text is written out under an opened check and at the top of the
  investigation dialog. The text lives in `CHECK_GUIDE` in `data/hints.ts`.
- An opened check no longer shows the hover, which repeated and covered the
  text written out beneath it.

## 2026-11-30 — the filter applies as you type

- Data Dictionary: the filter box applies by itself a moment after typing
  stops (Enter still applies at once), so the box and the grid never
  disagree. A "Clear filters" button resets the box and the term.

## 2026-11-30 — Term dropdown and multi-word filter on the Data Dictionary

- Tables and views with an ACADEMIC_PERIOD column get a Term dropdown beside
  the filter box.
- The filter box takes several words, all of which must match: a plain word
  is found in any column, and `COLUMN=value` matches one column exactly.

## 2026-11-30 — investigate a flagged row

- Edit Checks: clicking a sample row, or a planted-defect row, opens an
  investigation dialog. It shows what the check saw, the student's whole
  term and person records from the in-memory database with the offending
  fields highlighted, and buttons that open the Data Dictionary on a table
  already filtered to that id.
- Every field list (here and in the Data Dictionary's row detail) has a Copy
  button per value, to carry an id to another page.
- Deep link: `#/view/dictionary?object=<NAME>&filter=<text>`.

## 2026-11-29 — About text: the course companion

- The About box and the README now describe the sandbox as the companion to
  the self-guided course Intro to HEI & IPEDS: a teaching model on synthetic
  data that needs no approval to use. Corrections are invited.

## 2026-11-29 — row detail on the Data Dictionary

- Clicking a row (or focusing it and pressing Enter) opens a dialog with
  every field top to bottom: column, stored value, and what a coded value
  means. Previous / Next step through the page; a record with a PERSON_UID
  can filter the grid to that person's rows.
- `react-app/src/lib/decode.ts`: the code meanings, limited to codes the
  schema documents.

## 2026-11-29 — the row grid fits the window

- Data Dictionary: the page of rows is sized to the window (5 to 25 rows), so
  the whole grid and its horizontal scrollbar are visible without scrolling
  the page. It re-fits when the window is resized.

## 2026-11-29 — rows first on the Data Dictionary

- The Rows section, with its "Load the database" button, now sits directly
  under the table's name and description; the column list follows it.
- The load prompt is one compact row: the button, then a line of explanation.

## 2026-11-29 — the site opens on Data Flow

- With no view in the address, the site now opens on the Data Flow tab
  instead of the Enrollment Dashboard. `#/view/dashboard` still opens the
  dashboard directly.

## 2026-11-29 — collapsible column list on the Data Dictionary

- The column list is a collapsible section. It is open until the database is
  loaded, then closes by itself so the rows are in view; collapsed, it shows
  the first few column names. A click reopens it, and that choice sticks.

## 2026-11-29 — the database, browsable in the browser

- `tools/build-data.py` stages the whole SQLite database for the site as
  `react-app/public/data/ods.sqlite.gz` (compacted, gzipped without a
  timestamp so an unchanged database gives an identical file; about 2 MB) and
  records its size in `manifest.json`.
- `react-app/public/vendor/`: sql.js 1.17.0 (SQLite compiled to WebAssembly,
  MIT licence included), loaded with a script tag, so `package.json` and the
  bundle are unchanged.
- `react-app/src/lib/db.ts`: loads the database into memory on demand, with
  progress; `resetDatabase()` reopens the original.
- Data Dictionary: a "Rows" panel pages through any table or view, 25 rows at
  a time, with a contains-anywhere filter.
- SQL: a "Run a query" box with five ready-made queries, Ctrl+Enter to run,
  and a result grid.
- PWA: the database and the engine are fetched on demand and cached at run
  time, not precached.

## 2026-11-29 — acronyms spelled out in the tab hovers

- The IPEDS and Ohio HEI tab hovers now say what the acronyms stand for.

## 2026-11-29 — title spelled out on wide screens

- The masthead reads "Institutional Research Reporting Sandbox" above 760px
  and keeps "IR Reporting Sandbox" on phones, so the mobile layout is
  unchanged.

## 2026-11-28 — the address in a hover tip is clickable

- A hover tip that shows a web address now holds a real link. The tip stays
  up briefly when the pointer leaves its box or arrow, so the pointer can
  travel into the tip and click the address. Clicking the box or arrow still
  opens the same site.

## 2026-11-28 — web addresses in the Data Flow hover text

- A Data Flow box or arrow that refers to a web site now shows its address
  under the hover text and opens it in a new tab on click: the IPEDS Data
  Collection System and import specifications, ODHE's HEI system page and SN
  file documentation, NCES "Use the Data", and ODHE's site. Addresses are in
  `FLOW_URLS` in `data/hints.ts`.
- `HoverTip`: optional `data-tip-url`.

## 2026-11-28 — hover text on the Data Flow arrows

- Each arrow on the Data Flow diagram now has a hover explanation: what moves
  along it and in which format, including the formats the receiving system
  accepts (IPEDS: fixed length, key-value pair or XML, or manual entry; HEI:
  fixed-width text or CSV). A wide invisible copy of each line catches the
  pointer; the line highlights on hover.
- `HoverTip`: `data-tip-at="pointer"` anchors a tip to the cursor.

## 2026-11-28 — Data Flow tab moved first

- The Data Flow tab is now the first tab and the first entry under
  Menu > View, since it is the map for the other six. The site still opens
  on the Enrollment Dashboard.

## 2026-11-28 — link to the companion course

- Menu → Links: "Course: Intro to HEI & IPEDS", the course that uses this
  sandbox for its producer-side callouts and optional labs.

## 2026-11-28 — Data Flow view

- `react-app/src/views/FlowView.tsx`: a seventh tab with one diagram of the
  cycle, left to right: Banner, the ODS, derivations, the IPEDS / HEI /
  dashboard views, edit checks, the files, where each is sent, and what the
  agencies do next. A dashed return path shows held-back rows going back to
  the source to be corrected.
- Each box has a hover explanation; solid boxes link to the table, script,
  file or tab they stand for. Boxes show live counts from the staged data.
- Deep links added for the links: `#/view/ipeds?tab=cells|file|rules`,
  `#/view/hei?tab=sn|se|codes`, `#/view/sql?file=<name>`.

## 2026-11-28 — hover explanations

- `react-app/src/components/HoverTip.tsx`: one shared tooltip, shown on hover
  and keyboard focus for any element with a `data-tip` attribute; positioned
  at the document root so scrolling containers never clip it.
- `react-app/src/data/hints.ts`: all hover text in one file, each line
  describing what the sandbox actually computes.
- Explanations on the masthead, stats strip, the six view tabs, the footer
  stamps, and everything on the Enrollment Dashboard: tiles, chart titles,
  every bar and column, term labels, and the programs table headings.
- The same on the other five views: their tiles, sub-tabs (Survey cells /
  Key-value upload file / How the cells are derived; SN / SE / Codes & edits;
  the Edit Checks scope filter), card titles and table headings. IPEDS: each
  Part A line and race/ethnicity column, and every survey variable name. HEI:
  every SN and SE field, in the shaded records, the layout table and the code
  tables. Edit Checks: each result pill. Dictionary and SQL: each object and
  script in the side list.
- Header figures are links: headcount opens the dashboard, people and
  registrations open their tables in the Data Dictionary, "edit checks" opens
  Edit Checks, and "failing" opens it showing only the failing rules. Deep
  links: `#/view/validation?show=errors|warnings|passed` and
  `#/view/dictionary?object=<NAME>`.
- Edit Checks: a result filter (All results / Failing / Warnings / Passing,
  each with its count) beside the scope filter.
- `react-app/src/lib/tips.ts`: `tipBars`, shared by the views, builds a bar's
  hover text from its count, share and definition.
- `BarChart` / `TrendChart`: rows and columns carry `data-tip` in place of the
  browser-default SVG `<title>` tooltips.

## 2026-11-27 — initial build

- `tools/`: synthetic ODS generator (SQLite, stdlib only), IPEDS 12-Month
  Enrollment key-value exporter, HEI SN/SE exporters with pre-submission edits,
  20-rule validation, `build-data.py` orchestrator staging into
  `react-app/public/data/`.
- `tools/sql/`: ODS-shaped schema, derivations (IPEDS race rollup, GPA,
  distance ed), E12 Parts A–E as views, HEI SN/SE views.
- `react-app/`: Dashboard, IPEDS E12, HEI, Edit Checks, Data Dictionary and SQL
  views; fleet hamburger accordion menu, view tabs with `#/view/<id>` deep
  links, right-edge help pane, About dialog, CSV export, build stamp footer.
- `docs/specs.md`: what was verified about each format and where.
