# Format specifications — what was verified, and where

Pulled 2026-11-27. The sandbox's exporters follow these; where a detail could
not be verified it is labelled as an assumption in the app (HEI tab → Codes &
edits) rather than presented as fact.

## IPEDS 12-Month Enrollment (E12) — key-value pair upload

**Source:** NCES IPEDS survey materials / import specifications
(https://surveys.nces.ed.gov/ipeds/public/survey-materials/index), cross-checked
against the open-source `IPEDSuploadables` R package, which produces upload
files from the same specification and is maintained by an IR practitioner.

- File type "Key Value Pair File (*.txt)": one survey cell per line,
  comma-separated `KEY=VALUE` pairs, each line beginning `UNITID=…,SURVSECT=E1D,PART=…`.
- Part A keys: `LINE, RACE, SEX, COUNT`. Lines for 4-year degree-granting
  institutions: 1, 2, 3, 7, 11 (full-time) and 15, 16, 17, 21, 25 (part-time)
  — first-time / transfer-in / continuing degree-seeking UG, non-degree UG,
  graduate.
- Part B keys: `CREDHRSU, CONTHRS, CREDHRSG, RDOCFTE`.
- Part C keys: `LINE (1 degree-seeking UG, 2 non-degree UG, 3 graduate),
  ENROLL_EXCLUSIVE, ENROLL_SOME`.
- Part D keys: `FYSEXUG, FYSEXG` (students of unknown sex; the "another gender"
  detail was retired from this component in 2025-26).
- Part E keys: `RACE, SEX, COUNT` for high-school students.
- Part F keys: `ENROLLHS, ENROLLHS_WITHIN, ENROLLHS_OUTSIDE` (1 yes, 2 no, -2 n/a).
- Race/ethnicity codes 1–9: nonresident alien, Hispanic/Latino, American Indian
  or Alaska Native, Asian, Black or African American, Native Hawaiian or Other
  Pacific Islander, White, two or more races, unknown. Sex 1 men, 2 women.
- Upload order used by practitioners: A, C, B, D, E, F.

Not verified: NCES's import-spec pages are served as binary downloads that the
session could not open directly, so the key names come from the package's
writers rather than the PDF itself.

## Ohio HEI — header record and text-file rules

**Source:** ODHE, *Choose Ohio First HEI Data Reporters Training*, Sept 2026
(dam.assets.ohio.gov), and the Nov 2023 HEI Data Reporters Training deck.

- Header record: cols 01-04 institution code · 05-06 file type · 07-10 calendar
  year · 11-12 term · 13-18 number of records (not counting the header).
  Example `OHSUSE2020AU000050`.
- Files may be text (header record first) or CSV (column names in the first
  row). Each text record is a fixed number of characters; most fields are
  left-justified; no hard return at the end of the file.
- Submission windows (SE/SN/AP): Summer June 1 – Oct 1; Fall Oct 1 – Mar 1;
  Spring Feb 1 – Sep 1. SE once per student per admission area; SN every term.
- Three-step submission (data reporter uploads → reporter approves → ODHE
  approves); warnings let a file load, errors stop it.

## Ohio HEI — Student Enrollment (SN) file

**Source:** ODHE HEI file documentation, *Student Enrollment (SN) File*
(highered.ohio.gov/…/hei-enrollment/hei-sn) — read through search excerpts, as
the page refuses automated fetches.

| Cols | Field | Format |
|---|---|---|
| 1-4 | Campus | A4 |
| 5-13 | Student Identifier | AN9, left-justified |
| 14-15 | Student Rank | A2 (Rank Codes) |
| 16 | Residency Status | A1 (Residency Status Codes) |
| 17 | Special Status | A1 (CCP / PSEOP / senior citizen) |
| 18-19 | Student Subsidy Eligibility Status | A2 (EL eligible; IO ineligible-other, named for private COF reporters) |
| 20-24 | Cumulative GPA Credit Hours, hundredths | N5 |
| 25-30 | Cumulative GPA Quality Points, hundredths | N6 |
| 31-35 | Cumulative Credit Hours Earned, hundredths | N5 |
| 36-50 | Academic Program Code (UNDECI / TRAMOD) | AN15 |
| 51-56 | Major Field of Study (Subject Codes; UNDECI) | AN6 |
| 57 | Living Arrangements (L / D / U) | A1 |
| 58 | Incarcerated Student Status (Y/N) | A1 |
| 59 | Delete Switch (Y/N) | A1 |

Documented edits used: quality points ÷ GPA hours must equal the cumulative
GPA; warning B11 when non-residents are ≥ 50% of records; correction by
delete-and-reinsert with the delete switch.

Not verified: the Rank Codes and Residency Status Codes tables themselves (the
sandbox's FR/SO/JR/SR/MA/DR/HS/ND and R/N/E are labelled assumptions; code E is
documented in ODHE memos as a residency status added by statute).

## Ohio HEI — Student Entrance (SE) file (new HEI, effective AU 2017)

**Source:** ODHE HEI file documentation, *Student Entrance (SE) File*, via
search excerpts.

| Cols | Field | Format |
|---|---|---|
| 1-9 | Student Identifier | N9, left-justified |
| 10 | Institution Assigned Identifier Switch (Y = not an SSN) | A1 |
| 11-13 | Admission Area (HGH, UND, GRD, NDG, PRO) | A3 |
| 14 | Sex (M / F / N) | A1 |
| 15-22 | Date of Birth MMDDYYYY (UKUKUNKN if unknown) | AN8 |
| 23 | Hispanic/Latino Ethnicity (Y/N) | A1 |
| 24 | American Indian or Alaska Native (Y/N) | A1 |
| 25 | Asian (Y/N) | A1 |
| 26 | Black or African American (Y/N) | A1 |
| 27 | Native Hawaiian or Other Pacific Islander (Y/N) | A1 |
| 28 | White (Y/N) | A1 |
| 31-32 | Country code | AN2 |
| 33-34 | State of residency | A2 |

Positions 29-30 and 35 onward (county, ZIP, high-school fields, delete switch)
could not be verified, so the exporter writes SE in HEI's CSV form with column
names in the first row.

## Ellucian Banner ODS

**Source:** public ODS metadata sites at several Banner institutions
(University of Toledo, William & Mary, Missouri State, UC Riverside,
Northeastern), which publish the reporting-view data dictionaries.

- `GOVERNMENT_STUDENT` — "holds data on enrolled students needed for government
  reporting"; one row per person per academic period per student level per
  program number. Columns the sandbox mirrors: ACADEMIC_PERIOD, PERSON_UID,
  STUDENT_LEVEL, STUDENT_CLASSIFICATION(_BOAP), STUDENT_POPULATION,
  CURRENT_TIME_STATUS, PROGRAM, DEGREE, COLLEGE, MAJOR, PROGRAM_CLASSIFICATION
  (CIP), PRIM_ETHNICITY_CATEGORY, HISPANIC_LATINO_ETHNICITY_IND, RESIDENCY,
  CAMPUS, CENSUS_FTE_1, ENROLL_CENSUS_DATE1_IND, TOTAL_CREDITS,
  TOTAL_CREDITS_EARNED, TOTAL_GPA_CREDITS, TOTAL_QUALITY_POINTS, CUMULATIVE_GPA,
  PRIMARY_PROGRAM_IND, GENDER, BIRTH_DATE.
- `ENROLLMENT` (one row per person per period enrolled; ENROLLED_IND,
  CURRENT_TIME_STATUS from SFBETRM), `GPA`, `ACADEMIC_STUDY`,
  `ACADEMIC_OUTCOME`, `COURSE_SECTION`, `STUDENT_COURSE`, `PERSON_DETAIL`.
