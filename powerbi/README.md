# Power BI model — MVSU census enrollment

A Power BI report built on the sandbox's synthetic Banner-ODS data, modeled as
a star schema. Every number is synthetic ("Mahoning Valley State University"
does not exist). Names, student IDs and birth dates are not exported: the
model is keyed on `StudentKey` (PERSON_UID) only, like a de-identified IR
extract.

| File | What it is |
|---|---|
| `data/*.csv` | The tables, written by `tools/05_export_powerbi.py` |
| `measures.dax` | Every DAX measure, with comments |
| `expected-values.md` | The same numbers computed in SQL, to reconcile the report against |
| `model.tmdl` | The whole semantic model as code (tables, types, relationships, sort orders, measures, role) — written by `tools/06_build_tmdl.py` |
| `MVSU_Enrollment.pbix` | The report |

Re-export after the data changes (PowerShell):

```powershell
cd C:\projects\IR_ReportingSandbox; python tools\05_export_powerbi.py
```

## The model

| From (one side) | To (many side) | Column |
|---|---|---|
| DimTerm | FactEnrollment | AcademicPeriod |
| DimTerm | FactAward | AcademicPeriod |
| DimTerm | DimCourseSection | AcademicPeriod |
| DimCourseSection | FactRegistration | SectionKey |
| DimProgram | FactEnrollment | Program |
| DimProgram | FactAward | Program |
| DimRaceEthnicity | FactEnrollment | RaceKey |
| DimStudent | FactEnrollment | StudentKey |
| DimStudent | FactRegistration | StudentKey |
| DimStudent | FactAward | StudentKey |

All relationships are one-to-many, single direction. `FactRegistration` is
**not** related to `DimTerm` directly: the term reaches it through
`DimCourseSection` (a small snowflake), so a term slicer filters both the
seats offered and the registrations. `DataDefect` stays unrelated (it's a
list).

Grain: `FactEnrollment` = one student per census term (primary program only);
`FactRegistration` = one student per course section; `FactAward` = one degree
conferred.

## Fast path: build the model from code (2 minutes)

1. Power BI Desktop → **Blank report** → **TMDL view** (left rail).
2. Paste the contents of `model.tmdl` into the editor → **Apply** (Problems should be 0).
3. Click **Refresh now** in the banner and wait for the nine tables to load.
4. **Ctrl+S** before switching views.

The steps below build the same model by hand.

## Build it by hand (about 2 hours)

### 1. Load (15 min)

1. Power BI Desktop → **Get data → Text/CSV** → pick a file in
   `C:\projects\IR_ReportingSandbox\powerbi\data` → **Transform data**.
   Repeat (Home → New source → Text/CSV) for all nine files, so each is its
   own query. (Don't use Get data → Folder: it would stack them into one table.)
2. In Power Query, check types:
   - `AcademicPeriod`, `PriorYearPeriod`, `NextFallPeriod` → **Whole number**
     in every table (they must all be the same type or the relationships and
     the retention measure won't match).
   - `SectionKey` → Text. Dates → Date. `CensusFTE`, credits, GPA fields →
     Decimal number.
3. **Close & Apply.**

### 2. Model (20 min)

1. Model view: delete any relationships Power BI guessed, then create the ten
   above. Turn off **File → Options → Current file → Data load →
   Autodetect new relationships**.
2. **Sort by column** (Column tools): `DimTerm[Term]` by `TermSort`,
   `FactEnrollment[Classification]` by `ClassificationSort`,
   `FactEnrollment[AgeBand]` by `AgeBandSort`,
   `DimRaceEthnicity[RaceEthnicity]` by `RaceSort`.
3. Hide key and sort columns from report view (`StudentKey`, `SectionKey`,
   `*Sort`, `PriorYearPeriod`, `NextFallPeriod`, `IsFTFTCohort`, the `Is*`
   flags).
4. Set `DimTerm[AcademicPeriod]` and the `*Key` columns' **Summarization** to
   *Don't summarize*.

### 3. Measures (20 min)

Home → **Enter data** → name the table `_Measures` → Load. Paste each measure
from `measures.dax` into it and set the display folders. Format: `Full-time %`,
`Share of Headcount`, `Headcount YoY %`, `Retention Rate`, `DFW Rate`,
`Fill Rate` as Percentage, 1 decimal; `FTE` 1 decimal; `Term GPA` 2 decimals.

### 4. Pages (60 min)

1. **Enrollment Overview** — cards: Headcount, FTE, Full-time %, Headcount
   YoY %. Clustered column: Headcount by `DimTerm[Term]`. Stacked bar:
   Headcount by `CollegeName` with `StudentLevel` as legend. Slicers: Term,
   StudentLevel, CollegeName. Title from the `Page Title` measure.
2. **Student Profile** — bars: Headcount by RaceEthnicity, AgeBand,
   EntryPopulation, Residency, DistanceEd; table of the top 10 HomeCounty
   (Top N filter). Use `Share of Headcount` in tooltips.
3. **Retention** — slicer Term = Fall 2024. Matrix: rows `CollegeName`,
   values FTFT Cohort, Retained Next Fall, Retention Rate (conditional
   formatting: background color scale on Retention Rate). Card: Retention
   Rate.
4. **Course Outcomes** — matrix: rows `Subject` → `Course` (drill down),
   values Registrations, Term GPA, DFW Rate, Fill Rate. Clustered bar: DFW
   Rate by `InstructionMethod`.
5. **Program Detail** (drill-through) — add `DimProgram[ProgramName]` to the
   drill-through well; cards for Headcount, FTE, Awards; Headcount by Term.
   Right-click a program anywhere → Drill through.
6. **Data Quality** — table of `DataDefect`; cards for Invalid Race Records
   and Planted Defects; a table of Headcount, FTE and Retention Rate by Term to
   tick off against `expected-values.md`.

### 5. Security (10 min)

Modeling → **Manage roles** → role `STEM Dean`, table `DimProgram`, filter
`[College] = "ST"`. Test with **View as → STEM Dean**: headcount drops to the
STEM programs. Note what it does *not* filter: `FactRegistration` has no
program, so course outcomes stay institution-wide — fixing that needs the
student's program per term on the registration fact (or a bridge table).

In the Service this would be dynamic: a security table of
`UserEmail, College` and a filter of
`[College] IN CALCULATETABLE(VALUES(Security[College]), Security[UserEmail] = USERPRINCIPALNAME())`.

### 6. Reconcile (10 min)

Every figure in `expected-values.md` should match the Data Quality page
exactly: Fall 2024 headcount 4,009, Fall 2025 4,195 (+4.6%), FTFT retention
551 / 729 = 75.6%, unduplicated 12-month headcount 4,647 (filter
`DimTerm[InE12Window] = 1`), Spring 2026 DFW rate blank.

Save as `powerbi\MVSU_Enrollment.pbix`.

## Design points worth explaining

- **Star schema, not one flat table**: facts at a stated grain, descriptive
  dimensions, one-way filters. Smaller model, simpler DAX, no ambiguous paths.
- **Headcount is DISTINCTCOUNT**: fall census headcount and the IPEDS
  12-month unduplicated headcount come from the same measure, only the term
  filter differs. `Student-Terms` shows the duplicated count beside it.
- **Census data**: every fact row is from the frozen census snapshot, so the
  numbers don't drift as registration changes after the census date.
- **Retention follows the IPEDS cohort**: first-time, full-time,
  degree-seeking undergraduates; the cohort's attributes are fixed at entry;
  BLANK (not 0%) when the next fall hasn't happened.
- **BLANK vs zero**: DFW for an ungraded term is blank, not 100%.
- **Small-cell suppression**: `Headcount (Suppressed)` blanks cells under 10
  for anything published outside the office.
- **Reconciled to source**: the SQL in the export script and the DAX are two
  independent calculations of the same numbers.
