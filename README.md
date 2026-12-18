# IR Reporting Sandbox

A working model of the reporting cycle an institutional-research office runs:
student data lands in Banner, the Operational Data Store (ODS) flattens it for
reporting, the analyst extracts it with SQL, checks it, files it with the
federal government (**IPEDS**) and the state (**Ohio HEI**), and turns the same
data into dashboards. Built as a React + TypeScript + Vite PWA on GitHub Pages
over a Python/SQLite data pipeline.

**Live site:** https://mikecostarella.github.io/IR_ReportingSandbox/

Created by Mike Costarella, Costarella Innovations, LLC.

> **Every number in this sandbox is synthetic.** "Mahoning Valley State
> University" does not exist, IPEDS unit id 999999 is the test id, and no real
> student, employee or institution is represented. It is a teaching sandbox,
> the companion to the self-guided course
> [Intro to HEI & IPEDS](https://mikecostarella.github.io/CS_IntroToHEI_IPEDS/):
> a model of the file layouts and the work on data that needs no approval to
> use, not a production reporting system.

## What it does

- **Enrollment Dashboard** — census headcount by term and level, FTE, full-time
  share, first-year retention, mix by college / classification / entry
  population / race-ethnicity (IPEDS rollup) / residency / home county, distance
  education, awards, largest programs.
- **IPEDS 12-Month Enrollment** — the E12 survey built from the ODS: the Part A
  matrix (line × race/ethnicity × sex), Parts B–F, the **key-value pair upload
  file** exactly as the IPEDS Data Collection System takes it, and a plain-English
  account of how each cell is derived.
- **Ohio HEI files** — the **Student Enrollment (SN)** fixed-width file with
  its header record and 59-column layout (rendered with a column ruler and each
  field shaded), the **Student Entrance (SE)** file in HEI's CSV form, the code
  tables, and the records the pre-submission edits held back.
- **Edit Checks** — twenty pre-submission rules across the ODS, IPEDS and HEI,
  each with its rule, severity, rows caught and a sample; plus the seven defects
  deliberately planted in the data and whether each was caught (7 of 7).
- **Data Dictionary** — every table and view with its columns and row counts,
  and its rows: the whole database loads into the browser's memory on demand
  (SQLite compiled to WebAssembly, a 2 MB download, no server).
- **SQL** — the schema, derivation and survey-view scripts, copyable, plus a
  query box that runs your own SQL against the same in-memory database.
- **Data Flow** — one diagram of the whole cycle: where the data comes from,
  each process that reshapes it, the files produced, where they are sent, and
  the return path for rows held back by the edits. Each box links to the tab,
  table or script it stands for.
- **Data Calendar** — the same work across the reporting year, August to July:
  one lane for each part of the diagram, with the IPEDS collection windows, the
  Ohio HEI file dates and today marked.
- **Object Model** — what one row stands for in each table and view, and how
  they join: counts, the key test, and each join written out and runnable.
- **Hover explanations** — on every view, rest the pointer on a tab, tile, chart
  title, bar, table heading, survey variable or file field for a plain-English
  account of what it shows and how it is calculated. All of the text is in `react-app/src/data/hints.ts`.
- Fleet **hamburger accordion menu** (View, Tools, Data Sources, Education Apps, My Ohio Pages,
  Links), **view tabs** callable from the URL (`#/view/ipeds`, `#/view/hei`, …),
  a **help pane** that slides in at the right edge, CSV export of the current
  view (UTF-8 BOM, RFC-4180), download of the submission files, and a **build
  timestamp** in the footer. Installable PWA.

## What is real, and what is not

| Real (from published specifications) | Sandbox assumption |
|---|---|
| IPEDS key-value pair file format; E12 Part/line/key structure; Part A line numbers for 4-year degree-granting institutions; race/ethnicity rollup rules | The institution, every person and registration, the credit-hour FTE divisors |
| ODHE HEI header record (institution · file type · year · term · record count) and text-file rules (fixed length, left-justified, CRLF, no trailing line break) | — |
| HEI SN record layout, all 59 columns | Rank, residency and special-status **code values** (ODHE's verification tables could not be fetched; the HEI tab says which codes are documented and which are labelled assumptions) |
| HEI SE field list and positions through column 34 | SE is written in HEI's CSV form rather than guessing the remaining fixed positions |
| Ellucian ODS view names `GOVERNMENT_STUDENT`, `PERSON_DETAIL`, `ENROLLMENT`, `STUDENT_COURSE`, `ACADEMIC_OUTCOME`, and most of the column names kept from them | The sandbox keeps a subset of each view's columns; see Known simplifications below |

### Known simplifications

The model is deliberately small. Checked against the column catalog of a
production ODS (November 2026), these are the places where it departs from a
real reporting environment:

- **Few columns.** Each view keeps a handful of columns; the real views carry
  from about 50 to more than 200.
- **Stand-in reference tables.** `ACADEMIC_PERIOD`, `PROGRAM`, `COURSE_SECTION`
  and `CENSUS_SNAPSHOT` are sandbox names. A real ODS holds terms, programs of
  study and scheduled sections in other, much wider views.
- **Census.** As in the ODS, the census population is marked by
  `ENROLL_CENSUS_DATE1_IND` on `ENROLLMENT` and `GOVERNMENT_STUDENT`. The
  census date and whether a term is frozen sit in `CENSUS_SNAPSHOT`, which
  stands in for the point-in-time copies an IR office reports from. A real ODS
  also carries a second census indicator and more than one FTE calculation.
- **Convenience flags.** College Credit Plus, distance education,
  living arrangement, HEI admission area, subsidy eligibility, the five race
  flags and first generation sit directly on `GOVERNMENT_STUDENT` and
  `PERSON_DETAIL`. In a real warehouse they come from other views or from
  fields an institution defines for itself.
- **Two HEI files.** Only SN and SE are modelled, and SE carries a subset of
  its fields. An institution submits several more file types.

Already corrected: `STUDENT_COURSE.COURSE_CREDITS` (was `CREDIT_HOURS`).

Specification sources are linked under **Data Sources** in the app's menu and
summarised in [`docs/specs.md`](docs/specs.md).

## Power BI

`powerbi/` holds the same data exported as a Power BI star schema, the DAX
measures, the expected values to reconcile against and a build guide — see
[powerbi/README.md](powerbi/README.md).

## Repository layout

```
IR_ReportingSandbox/
├─ tools/                      Python 3.10+, standard library only
│  ├─ 01_generate_ods.py       synthetic ODS -> tools/out/ods.sqlite
│  ├─ 02_export_ipeds_e12.py   IPEDS key-value upload file + e12.json
│  ├─ 03_export_hei.py         HEI SN (fixed-width) + SE (csv) + hei.json
│  ├─ 04_validate.py           edit checks -> validation.json
│  ├─ build-data.py            runs 01–04, writes dashboard/dictionary/sql JSON,
│  │                           stages everything into react-app/public/data/
│  └─ sql/
│     ├─ 001_schema.sql        ODS-shaped tables
│     ├─ 010_derive.sql        race rollup, GPA, distance-ed derivations
│     ├─ 020_ipeds_e12_views.sql  v_e12_student + Parts A–E as views
│     └─ 030_hei_views.sql     v_hei_sn, v_hei_se
├─ react-app/                  React 18 + TypeScript (strict) + Vite + vite-plugin-pwa
│  ├─ public/data/             the staged JSON and submission files (committed)
│  └─ src/
│     ├─ views/                Dashboard, Ipeds, Hei, Validation, Dictionary, Sql
│     ├─ components/           MainMenu, BuildStamp, BarChart, TrendChart, Panels
│     └─ styles/               tokens.css (fleet palette), global.css
├─ docs/specs.md               what was verified about each format, and where
└─ .github/workflows/deploy.yml  build react-app/ and deploy to GitHub Pages
```

## Rebuilding the data

```powershell
cd C:\projects\IR_ReportingSandbox\tools; python build-data.py
```

Deterministic for a given seed (`--seed`, default 20261201); `--students` sets
the approximate Fall 2025 headcount. Only `react-app/public/data/` changes; the
SQLite database stays in `tools/out/` and is not committed.

## Building the app

```powershell
cd C:\projects\IR_ReportingSandbox\react-app; npm install; npm run build
```

`npm run build` runs `tsc -b && vite build`. `npm run dev` serves it locally.

## Data

| What | Source |
|---|---|
| IPEDS import specifications | https://surveys.nces.ed.gov/ipeds/public/survey-materials/index |
| IPEDS 12-Month Enrollment | https://nces.ed.gov/ipeds/use-the-data/survey-components/9/12-month-enrollment |
| ODHE HEI file documentation — SN, SE | https://highered.ohio.gov/data-reports/hei-system/hei-file-doc/hei-enrollment/hei-sn · …/hei-se |
| ODHE HEI data reporters training (header record, text-file rules, submission windows) | https://dam.assets.ohio.gov/image/upload/highered.ohio.gov/hei/COF-HEI_Data_Reporters_Training_Sept_2026_FINAL.pdf |
| Ellucian ODS reporting views | public ODS metadata sites, e.g. https://reports.utoledo.edu/metadata/metadata92/GOVERNMENT_STUDENT_ODS_target.html |
| Key-value writer cross-check | IPEDSuploadables (R package) — https://github.com/AlisonLanski/IPEDSuploadables |

© 2026 Costarella Innovations, LLC. All rights reserved.
