// Hover explanations. Every piece of hover text in the app lives here so the
// wording can be edited in one place. Each string describes what the sandbox
// actually computes (see tools/build-data.py and tools/sql/), in plain English.
//
// Shown by components/HoverTip.tsx on any element carrying a data-tip attribute.

import type { AppView } from "../components/MainMenu";

export const HINTS = {
  masthead: {
    pipeline:
      "The reporting cycle this sandbox models, left to right: student records in a Banner-style Operational Data Store (ODS), SQL extracts, the federal (IPEDS) and state (Ohio HEI) submission files, the checks run before filing, and dashboards built from the same data.",
    menu: "Menu: switch views, export the current view as CSV, download the submission files, and open the data sources and links.",
    help: "Help: what each tab shows and how to read the submission files.",
  },

  stats: {
    headcount:
      "Students enrolled on the Fall 2025 census date, each counted once. The same figure as the first tile on the dashboard. Click to open the dashboard.",
    people:
      "Rows in PERSON_DETAIL: every made-up person in the database, across all five terms. Higher than any one term's headcount because students arrive and leave. Click to see the table in the Data Dictionary.",
    registrations:
      "Rows in STUDENT_COURSE: one per student per course section, across all terms. Credit hours and distance-education status are built up from these. Click to see the table in the Data Dictionary.",
    checks:
      "Rules run before anything is filed, across the ODS, the IPEDS survey and the HEI files. Click to see all of them on the Edit Checks tab.",
    failing:
      "The error-level rules that caught at least one row. The defects behind them were planted on purpose. Click to see just these rules.",
    synthetic:
      "Every person, registration and count here is generated. Mahoning Valley State University is fictional, and IPEDS unit id 999999 is the test id.",
  },

  tabs: {
    dashboard: "Census headcount, FTE, retention and the enrollment mix, drawn from the same data the submission files use.",
    ipeds: "IPEDS is the Integrated Postsecondary Education Data System, the federal government's annual survey of colleges. This tab shows its 12-Month Enrollment survey built from the ODS: every student enrolled during the year, counted once, and the upload file as IPEDS takes it.",
    hei: "HEI stands for Higher Education Information, the Ohio Department of Higher Education's data system for the state's public colleges and universities. This tab shows Ohio's state submission: the Student Enrollment (SN) and Student Entrance (SE) files, with their layouts, code tables and the records held back.",
    validation: "The rules run before anything is filed, the rows each one caught, and the defects planted to test them.",
    dictionary: "Every table and view in the ODS-shaped database, with its columns and row counts, and the rows themselves once the database is loaded.",
    sql: "The scripts themselves: the schema, the derivations, and the views that produce each survey cell. A query box runs your own SQL against the same data.",
    flow: "One diagram of the whole cycle: where the data comes from, each process that reshapes it, and where it is sent.",
    calendar: "The reporting year on one timeline, August to July: the academic calendar, data store reloads, campus counts, the IPEDS collection windows, the Ohio HEI file dates and what NCES publishes. One lane for each part of the Data Flow diagram, with today marked.",
    model: "Object model: what one row stands for in each table and view (its grain), and which columns join one to another. Hover a box, a line or a table for the counts, the key test and the join, then browse or query it.",
  } satisfies Record<AppView, string>,

  tiles: {
    headcount:
      "Students enrolled on the census date (the 14th day of the term), each counted once in their primary program. Census is the official point-in-time count: adds and drops after that date do not change it.",
    change:
      "Percent change in census headcount from the previous fall. Fall is compared with fall because spring and summer terms are always smaller.",
    fte:
      "Full-time equivalent: total credit hours restated as a number of full-time students. Here undergraduate credits are divided by 12 and graduate credits by 9. Those divisors are this sandbox's assumption, and each reporting body sets its own. FTE can exceed headcount when many students carry more than the full-time minimum.",
    fullTime:
      "Share of census students carrying a full-time load: 12 or more credits for undergraduates, 9 or more for graduate students.",
    retention:
      "Of the full-time, first-time, degree-seeking undergraduates who started in Fall 2024, the share enrolled again in Fall 2025. This is the standard first-to-second-year retention measure.",
    census:
      "The date Fall 2025 enrollment was captured, and whether that snapshot is frozen. A frozen snapshot is a saved copy that no longer changes, so every report for the term uses the same numbers.",
  },

  cards: {
    byTerm:
      "Census headcount for each term in the sandbox, split by level. Hover a column for its count, or a term name for a note about that term.",
    byCollege:
      "Fall 2025 students grouped by the college that owns their primary program. Hover a bar for the undergraduate and graduate split.",
    byClassification:
      "Class standing for undergraduates, set by credits earned, and degree level for graduate students. High-school and non-degree students are shown separately.",
    byPopulation:
      "How each student entered, or stands, this term. IPEDS reports first-time and transfer-in students on different lines from continuing students, so this split feeds the federal survey directly.",
    byRace:
      "Each student is placed in exactly one federal category, in a fixed order: nonresident first, then Hispanic/Latino of any race, then two or more races, then the single race reported. No race reported is Unknown.",
    sex:
      "IPEDS collects sex as men and women. Students with no value on record are counted as unknown and reported in a separate part of the survey.",
    byResidency:
      "Residency for tuition purposes, which is not the same as where a student lives. It decides in-state or out-of-state fees and Ohio subsidy eligibility.",
    byCounty: "The ten counties where the most Fall 2025 students have their home address.",
    distanceEd:
      "Each student's Fall 2025 schedule sorted the way IPEDS asks: every course online, some online, or none online. Derived from the instruction method of each registered section. Hybrid sections are not counted as online.",
    sections: "Course sections, not students: how many sections were offered in each delivery mode in Fall 2025.",
    awards:
      "Degrees conferred across the terms shown, by level. Awards are counted, not people, so a student who earns two degrees is counted twice.",
    programs: "The twelve programs with the most Fall 2025 students. The CSV export has all of them.",
  },

  columns: {
    program: "The program of study a student is admitted to: a degree plus a major.",
    college: "Code of the college that owns the program.",
    degree: "The credential the program leads to, such as BS or MBA.",
    cip: "Classification of Instructional Programs: the federal six-digit code for a field of study. It lets programs be compared across institutions, and IPEDS reports by it.",
    fall2024: "Students with this as their primary program in Fall 2024.",
    fall2025: "Students with this as their primary program in Fall 2025.",
    fullTime: "Share of the program's Fall 2025 students carrying a full-time load.",
    gpa: "Average cumulative GPA of the program's Fall 2025 students, on a 4.0 scale.",
  },

  footer: {
    data: "When the Python pipeline last generated the synthetic database and the files this site reads.",
    build: "When this version of the site was built.",
  },
};

/** Per-bar definitions, keyed by the label the chart shows. */
export const TERM_HINT: Record<string, string> = {
  "Fall 2024": "The previous fall: the baseline for the year-over-year change and the starting term of the retention cohort.",
  "Spring 2025": "Spring headcount normally sits below fall, because some students finish in December and others do not return.",
  "Summer 2025": "Summer is a much smaller term. Most students do not enroll.",
  "Fall 2025": "The current reporting term. The tiles and the charts below all describe this term.",
  "Spring 2026": "In progress. Its census snapshot is not frozen yet, so this count can still change.",
};

export const POPULATION_HINT: Record<string, string> = {
  "First-time": "New to college this term, with no earlier college enrollment after high school.",
  "Transfer-in": "New to this institution, having attended another college first.",
  Continuing: "Enrolled here in an earlier term and still enrolled.",
  Readmit: "Returning after a break in enrollment.",
  "Non-degree": "Taking courses without seeking a degree or certificate.",
  "High school (CCP)": "High-school students earning college credit through Ohio's College Credit Plus program.",
};

export const CLASS_HINT: Record<string, string> = {
  Freshman: "Undergraduates with fewer than 30 credits earned.",
  Sophomore: "Undergraduates with 30 to 59 credits earned.",
  Junior: "Undergraduates with 60 to 89 credits earned.",
  Senior: "Undergraduates with 90 or more credits earned.",
  "Master's": "Graduate students in a master's program.",
  Doctoral: "Graduate students in a doctoral program.",
  "High school": "High-school students taking college courses (College Credit Plus).",
  "Non-degree": "Enrolled in courses but not in a degree or certificate program.",
};

export const RACE_HINT: Record<string, string> = {
  Nonresident: "Not a U.S. citizen or permanent resident. Reported here whatever race or ethnicity is on record. IPEDS now labels this category \"U.S. Nonresident\".",
  Hispanic: "Hispanic or Latino, of any race.",
  "Am. Indian": "American Indian or Alaska Native. One race reported, and not Hispanic/Latino.",
  Asian: "One race reported, and not Hispanic/Latino.",
  Black: "Black or African American. One race reported, and not Hispanic/Latino.",
  "Pac. Islander": "Native Hawaiian or Other Pacific Islander. One race reported, and not Hispanic/Latino.",
  White: "One race reported, and not Hispanic/Latino.",
  "Two+": "Two or more races reported, and not Hispanic/Latino.",
  Unknown: "No race or ethnicity on record.",
};

export const RESIDENCY_HINT: Record<string, string> = {
  "In-state": "Ohio resident for fee purposes.",
  "Out-of-state": "U.S. student whose residence for fee purposes is another state.",
  "Nonresident alien": "Not a U.S. citizen or permanent resident.",
};

export const DISTANCE_HINT: Record<string, string> = {
  "No online courses": "Every registered section this term meets in person or hybrid.",
  "Some online": "At least one registered section is fully online, but not all of them.",
  "Exclusively online": "Every registered section this term is fully online.",
};

export const AWARD_HINT: Record<string, string> = {
  Associate: "Two-year degrees.",
  "Bachelor's": "Four-year undergraduate degrees.",
  "Master's": "Graduate degrees at the master's level.",
  "Doctoral (research)": "Research doctorates such as the PhD.",
};

// ============================================================ IPEDS 12-Month Enrollment view
export const IPEDS_HINTS = {
  cycle: {
    title:
      "IPEDS (the federal Integrated Postsecondary Education Data System) collects its surveys in three windows a year. Unlike HEI, which takes files of student records, IPEDS takes totals entered into survey forms, so the workflow is a calendar and a sign-off, not a load order.",
    loop: "Edits are the checks the IPEDS Data Collection System runs on each form, against the form itself and against last year. Each one is fixed or explained in writing. The keyholder is the person at the institution responsible for the submission; the coordinator, usually at the state level, applies the second lock about two weeks later.",
    source: "The NCES schedule page could not be read from here, so these dates come from copies that institutions and state agencies posted. Check them on the IPEDS Data Collection System login page before relying on them.",
    collections: {
      Fall: "Fall collection: opened September 16 and closed to keyholders October 28, 2026; coordinators closed November 12. Already done for this year.",
      Winter: "Winter collection: opened December 9, 2026. Keyholder close February 10, 2027; coordinator close February 24. This is the work in progress right now.",
      Spring: "Spring collection: opened December 9, 2026 alongside winter. Keyholder close April 7, 2027; coordinator close April 21.",
    } as Record<string, string>,
    parts: {
      CST: "CST (Cost I): published tuition, fees and cost of attendance for the current year.",
      C: "C (Completions): degrees and certificates conferred between July 1 and June 30, by program, award level, race/ethnicity and sex.",
      E12: "E12 (12-month Enrollment): the survey this tab builds. The fall 2026 collection reported July 1, 2025 to June 30, 2026, the window this tab builds.",
      CST2: "CST (Cost II): the second part of the Cost survey, including net price. Revisions to cost of attendance are made here.",
      SFA: "SFA (Student Financial Aid): how many students received each kind of aid, and how much.",
      GR: "GR (Graduation Rates): the share of a full-time, first-time cohort that finished within 150% of normal time.",
      GR200: "GR200 (200% Graduation Rates): the same cohort followed to 200% of normal time.",
      ADM: "ADM (Admissions): applicants, admits and enrollees, and admission test scores.",
      OM: "OM (Outcome Measures): four entering cohorts, including part-time and transfer-in students, followed for 4, 6 and 8 years.",
      EF: "EF (Fall Enrollment): the census-date headcount for the fall term. It sets the cohort that Graduation Rates and Outcome Measures follow in later years.",
      F: "F (Finance): revenues, expenses and assets, from the audited financial statements.",
      HR: "HR (Human Resources): employees by occupation, faculty status, race/ethnicity and sex.",
      ACTS: "ACTS (Admissions and Consumer Transparency Supplement): a new component. Institutions covered by preliminary injunctions in a pending federal case do not have to complete it while those stand.",
    } as Record<string, string>,
  },
  tiles: {
    headcount:
      "Every student enrolled for credit at any point between July 1 and June 30, counted once however many terms they attended. That is what \"unduplicated\" means, and why this is larger than any single term's headcount.",
    cells:
      "Part A is a grid. Each cell is one combination of enrollment line, race/ethnicity category and sex, and this is the number of cells that hold at least one student. The students in them add up to the figure underneath.",
    credits:
      "Part B, instructional activity: undergraduate credit hours from every counted registration in the 12 months. Graduate hours are reported separately, and doctoral students as an FTE.",
    file:
      "The text file sent to IPEDS, one line per survey cell. A cell that fails an edit check is held back instead of sent, because IPEDS would reject the whole import.",
  },
  tabs: {
    cells: "The survey as a person reads it: each Part laid out as a table or a chart.",
    file: "The same numbers as the machine reads them: the text file uploaded to the IPEDS Data Collection System, one cell per line.",
    rules: "The rules that turn term-by-term student records into survey cells, and the choice made wherever IPEDS leaves one to the institution.",
  },
  cards: {
    partA:
      "The core of the survey. Each row is an enrollment line (full- or part-time; first-time, transfer-in, continuing, non-degree or graduate). The columns are the nine race/ethnicity categories, each split into men and women. Hover a row's category or a column heading for its definition.",
    byLine: "The Part A row totals as a chart. Hover a bar for that line's definition.",
    byRace: "The Part A column totals: each federal race/ethnicity category, men and women combined.",
    partB:
      "How much instruction was delivered in the 12 months, measured in credit hours instead of people. IPEDS uses these hours to work out a full-time-equivalent enrollment.",
    partC:
      "The same students sorted by how much of their year was online. \"Exclusively\" means every counted registration in the 12 months was in an online section.",
    partDF:
      "Part D counts students whose sex is not on record, because Part A has only men and women columns. Part F is three yes/no questions about high-school students enrolled for credit.",
    partE:
      "High-school students taking college courses for credit, by race/ethnicity. They are also counted in Part A, on the non-degree undergraduate lines.",
    fileName: "The upload file. Its name carries the survey and the date it was generated.",
    fileBody:
      "Each line is one cell, written as KEY=VALUE pairs. UNITID is the institution's IPEDS id, SURVSECT names the survey, PART is the section, and the remaining pairs are that Part's keys and its count.",
    download: "Download the file exactly as it would be uploaded.",
    readable: "The same cells as a spreadsheet with labels, for checking by eye.",
    rules: "Where each number on this tab comes from, and the choices behind it.",
  },
  columns: {
    line: "IPEDS's own number for each kind of student. The numbers are not consecutive.",
    category: "The kind of student counted on the line.",
    men: "Men",
    women: "Women",
    total: "All students on the line: both sexes and every category.",
    cLine: "1 is degree- or certificate-seeking undergraduates, 2 is non-degree undergraduates, 3 is graduate students.",
    cGroup: "The group of students the line covers.",
    exclusive: "Every counted registration in the 12 months was in an online section.",
    some: "At least one online registration, and at least one that was not online.",
  },
  vars: {
    CREDHRSU: "IPEDS variable name. Credit hours taken by undergraduates across the 12 months, from every counted registration.",
    CONTHRS: "Clock (contact) hours, for programs measured in hours instead of credits. Zero here because every program is credit-based.",
    CREDHRSG: "Graduate credit hours. Doctoral hours are left out here and reported as RDOCFTE.",
    RDOCFTE: "Doctoral students expressed as full-time equivalents. This sandbox divides doctoral credit hours by 18. The divisor is the institution's own method.",
    FYSEXUG: "Undergraduates in the 12-month headcount with no sex on record.",
    FYSEXG: "Graduate students in the 12-month headcount with no sex on record.",
    ENROLLHS: "Does the institution enroll high-school students in college courses for credit?",
    ENROLLHS_WITHIN: "Are any of them enrolled through a formal dual-enrollment program? In Ohio that is College Credit Plus.",
    ENROLLHS_OUTSIDE: "Are any high-school students enrolled for credit outside such a program?",
  } as Record<string, string>,
};

/** Hover text for a Part A line, by IPEDS line number (4-year degree-granting). */
export function lineHint(line: number): string {
  const who: Record<number, string> = {
    1: "undergraduates seeking a degree or certificate who entered college for the first time during the year.",
    2: "undergraduates seeking a degree or certificate who transferred in from another college during the year.",
    3: "undergraduates seeking a degree or certificate who are neither first-time nor transfer-in this year.",
    7: "undergraduates not seeking a degree or certificate, including high-school students taking college courses.",
    11: "graduate students, by their level in the last term enrolled.",
  };
  const base = line >= 15 ? line - 14 : line;
  const attend = line >= 15 ? "Part-time" : "Full-time";
  return `Line ${line}. ${attend} ${who[base] ?? "students."} Full- or part-time is taken from the first term enrolled in the year.`;
}

/** Hover text for a race/ethnicity column heading, by IPEDS category 1-9. */
export function raceColumnHint(category: number, label: string): string {
  const rule: Record<number, string> = {
    1: "not a U.S. citizen or permanent resident; placed here whatever race is on record. IPEDS now labels this \"U.S. Nonresident\"",
    2: "of any race",
    8: "and not Hispanic/Latino",
    9: "nothing on record",
  };
  return `${label}: ${rule[category] ?? "the one race reported, and not Hispanic/Latino"}.`;
}

// ============================================================ Ohio HEI Files view
export const HEI_HINTS = {
  order: {
    title:
      "HEI (Ohio's Higher Education Information system) files refer to each other, so they are loaded parents first, like tables with foreign keys. A record that points at a student or course HEI has not seen yet is rejected or flagged.",
    loop: "The cycle each file goes through. The edit report is HEI's list of records that broke a rule. Certify means the institution signs off that the file is final. The Edit Checks tab is the sandbox's local version of the edit report. This is a general description; each office has its own routine.",
    inferred: "Inference: the order is worked out from the references between files, not from a published HEI calendar. Check the order and the deadlines against ODHE's HEI documentation.",
    steps: {
      "CI / AP":
        "CI (Course Inventory) lists the courses the institution offers; AP (Academic Programs) lists its programs. Sent yearly or when they change. Course Enrollment records must match a course in the inventory, and degrees must match a program. Not built in this sandbox. Position in the order is an inference.",
      SE: "SE (Student Entrance): one demographic record per student per admission area, sent once. HEI must have it before any SN, CN or DC record for that student. This part of the order is from the HEI file description. Click to open the file.",
      SN: "SN (Student Enrollment): one record per student for the term, with rank, residency and program. It refers to the student's SE (Student Entrance) record. Click to open the file.",
      CN: "CN (Course Enrollment): one record per student per course section, with credit hours. It refers to both the student and the Course Inventory, and it drives the state subsidy. Not built in this sandbox. Position in the order is an inference.",
      DC: "DC (Degree Certificate): one record per degree or certificate awarded. It refers to the student and the program. Not built in this sandbox. Position in the order is an inference.",
    } as Record<string, string>,
  },
  tiles: {
    term: "The term being reported. HEI names a term by year and a two-letter code: AU autumn, SP spring, SM summer.",
    sn: "Student Enrollment records in the file as sent, one per student for the term. Candidates are all the students who could be reported; any that fail an edit are held back.",
    se: "Student Entrance records: one demographic record per student. HEI must load these before the enrollment records that refer to them.",
    header:
      "The first line of the file. It names the institution, the file type (SN), the year, the term and how many records follow, so HEI can confirm it received the whole file.",
  },
  tabs: {
    sn: "The per-term enrollment file: rank, residency, subsidy eligibility, cumulative GPA and program for each student, as fixed-width text.",
    se: "The demographic file: sex, date of birth, race/ethnicity and residence for each student, sent once per admission area.",
    codes: "The values each coded field may hold, which of them ODHE documents and which are this sandbox's assumptions, and the checks run before the file is written.",
  },
  cards: {
    snFile:
      "Fixed-width means there are no commas or tabs. Every field sits at the same character positions in every record, so position alone says what a value is.",
    downloadSn: "Download the SN file exactly as it would be submitted.",
    rejectsCsv: "Download the records that failed an edit and were left out of the file.",
    ruler: "Column ruler. The top row marks the tens and the bottom row the ones, so you can read off the position of any character below.",
    layout: "The published record layout: where each field sits, how long it is, and what it may contain.",
    byRank: "Students by HEI rank code. \"??\" is a classification with no HEI rank, one of the defects planted in the data.",
    byResidency:
      "Blue bars: residency for fee purposes. Amber bars: whether the student is eligible for state subsidy. A non-resident is never subsidy-eligible.",
    rejects:
      "Records that failed an edit and were left out of the file. They go back to the office that owns the data to be corrected at the source, not patched in the export.",
    seFile: "CSV: comma-separated values, with the column names in the first row.",
    downloadSe: "Download the SE file exactly as it would be submitted.",
    byArea: "SE records by admission area: the level at which the student was admitted.",
    codes: "HEI checks every coded field against its own tables and rejects a file containing a value it does not recognise.",
    edits: "The checks the exporter runs on every record before writing the file.",
    more: "The other files a full HEI submission includes, which this sandbox does not generate.",
  },
  columns: {
    cols: "The character positions the field occupies in every record.",
    field: "The field's name. Hover a name for what it holds.",
    len: "Number of characters.",
    type: "Alphabetic: letters only. Alphanumeric: letters and digits. Numeric: digits only.",
    just: "Which side the value sits on when it is shorter than the field. Text is left-justified and padded with spaces; numbers are right-justified and padded with zeros.",
    domain: "The codes the field may hold, or the kind of content when it is not coded.",
    rejectId: "The student's identifier as it would appear in the file.",
    rejectProblem: "The edit the record failed.",
    rejectRank: "The rank code on the record.",
    rejectHours: "Cumulative GPA credit hours, in hundredths.",
    rejectPoints: "Cumulative quality points, in hundredths.",
    rejectProgram: "The student's program code.",
  },
  /** One line per SN / SE field, keyed by the field name in the layout. */
  fields: {
    CAMPUS: "Code of the campus where the student is enrolled.",
    STUDENT_IDENTIFIER: "The student's identifier: at most nine characters, no spaces.",
    STUDENT_RANK: "Class standing or level, as a two-letter HEI code such as FR, SR or MA.",
    RESIDENCY_STATUS: "Resident or non-resident for fee purposes.",
    SPECIAL_STATUS: "Marks a special enrollment category, such as College Credit Plus or senior citizen.",
    SUBSIDY_ELIGIBILITY: "Whether the student counts toward state subsidy.",
    CUM_GPA_CREDIT_HOURS_H: "Cumulative credit hours that count toward GPA, in hundredths with no decimal point: 01250 means 12.50.",
    CUM_GPA_QUALITY_POINTS_H: "Cumulative quality points (grade points times credits), in hundredths. Divided by GPA hours they give the GPA.",
    CUM_CREDIT_HOURS_EARNED_H: "Cumulative credit hours earned, in hundredths.",
    ACADEMIC_PROGRAM_CODE: "The institution's code for the student's program.",
    MAJOR_FIELD_OF_STUDY: "Subject code for the student's major.",
    LIVING_ARRANGEMENTS: "On campus, off campus, or unknown.",
    INCARCERATED_STATUS: "Y if the student is incarcerated, otherwise N.",
    DELETE_SWITCH: "Y marks a record sent to remove one submitted earlier. N is a normal record.",
    INSTITUTION_ASSIGNED_ID_SWITCH: "Y when the identifier is one the institution assigned.",
    ADMISSION_AREA: "The level the student was admitted at: HGH high school, UND undergraduate, GRD graduate, NDG non-degree graduate, PRO professional.",
    SEX: "Sex on record.",
    DATE_OF_BIRTH: "Written MMDDYYYY, with no separators.",
    HISPANIC_LATINO: "Y or N. Asked separately from race.",
    RACE_AMERICAN_INDIAN: "Y or N. A student can have Y in more than one race column.",
    RACE_ASIAN: "Y or N. A student can have Y in more than one race column.",
    RACE_BLACK: "Y or N. A student can have Y in more than one race column.",
    RACE_PACIFIC_ISLANDER: "Y or N. A student can have Y in more than one race column.",
    RACE_WHITE: "Y or N. A student can have Y in more than one race column.",
    NONRESIDENT_ALIEN: "Y if the student is not a U.S. citizen or permanent resident.",
    COUNTRY_OF_RESIDENCE: "Country of the student's home address.",
    STATE_OF_RESIDENCE: "State of the student's home address.",
    COUNTY_OF_RESIDENCE: "County of the student's home address.",
    ZIP_CODE: "ZIP code of the student's home address.",
    HS_GRADUATION_YEAR: "Year the student finished high school.",
    FIRST_GENERATION: "Y for a first-generation college student.",
  } as Record<string, string>,
};

// ============================================================ Edit Checks view
export const CHECK_HINTS = {
  tiles: {
    checks:
      "Rules run against the data before anything is filed. Clean: no row broke the rule. With errors: at least one row broke a rule that would stop a submission. With warnings: something unusual that needs an explanation but does not block filing.",
    rows: "Rows caught by all the checks together. A student-term is one student in one term, the unit most checks examine.",
    planted: "Seven mistakes were written into the data on purpose, each of a kind a real submission can contain. This is how many of them the checks found.",
    scope: "The data the checks cover: the IPEDS 12-month window and the HEI term.",
  },
  results: {
    all: "Every result.",
    errors: "Only the rules that failed: at least one row broke a rule that would stop a submission.",
    warnings: "Only the rules that raised a warning: unusual, but not blocking.",
    passed: "Only the rules no row broke.",
  },
  scopes: {
    all: "Every check.",
    ods: "Checks on the source data itself, before either submission is built.",
    ipeds: "Checks on the IPEDS 12-Month Enrollment survey.",
    hei: "Checks on the Ohio SN and SE files.",
  },
  cards: {
    edits: "\"Edit\" is the reporting term for a validation rule. IPEDS and HEI each run their own on what they receive; these run first, so problems are found before filing.",
    planted: "The seeded mistakes, with the check each one was expected to trip and whether it did.",
  },
  columns: {
    id: "The prefix gives the scope: ODS, E12 (IPEDS) or HEI.",
    scope: "The stage of the pipeline the check looks at.",
    check: "The rule's name, with the condition that must hold written underneath.",
    result: "Pass, or the severity and the number of rows that broke the rule. Click the row for a sample.",
    defectNo: "Defect number.",
    person: "PERSON_UID of the synthetic student the defect was written into.",
    defect: "What was changed in the data.",
    expected: "The check that should catch it.",
    caught: "Whether a check flagged this exact row.",
  },
  investigate: {
    row: "Click to investigate this row: copy its ids, see the whole record, and jump to the tables it comes from.",
    flagged: "The values the check reported for this row. Use the Copy buttons to take an id to another page.",
    lookup: "Each button opens that table or view in the Data Dictionary, already filtered to this id. The database loads first if it is not loaded yet.",
    record: "The full student record behind the flagged row, read from the in-memory database. The fields the check complained about are highlighted.",
    planted: "This row is one of the mistakes written into the synthetic data on purpose. In real data there is no such note: the rest of the record is the evidence.",
  },
  status: {
    pass: "No row broke this rule.",
    warn: "Warning: the rule found something unusual. It does not block a submission, but it needs an explanation.",
    fail: "Error: at least one row broke a rule that would stop the submission. The rows are held back until fixed at the source.",
  },
};

/**
 * What each edit check protects, and the proper way to deal with a failure.
 * Shown on hover over a check, under an opened check, and in the
 * investigation dialog. The owning offices named here are the usual ones;
 * every institution assigns them a little differently.
 */
export const CHECK_GUIDE: Record<string, { means: string; handle: string }> = {
  "ODS-01": {
    means: "Reported counts come from the census freeze: a copy of enrollment taken on the census date, so the same question gets the same answer a year later. A term with no freeze can only be read from live data, which keeps moving as students add, drop and withdraw.",
    handle: "Find out why there is no snapshot: the census date has not arrived yet, or the freeze job did not run. Ask whoever runs the freeze (usually IT or the Registrar) to take it, then rerun. Never report the term from live data without saying so. It is a warning, not an error, because a term still in progress is legitimately unfrozen; write down the reason and when it clears.",
  },
  "ODS-02": {
    means: "Every survey line is split by sex, and age and the HEI SE record need a birth date. A student with no person record, or with those fields blank, cannot be placed on any line.",
    handle: "Send the student to the office that owns the person record (usually Admissions or the Registrar) to complete it in Banner, then rerun. Do not guess a sex or a birth date. Unknown is a real answer with its own place in each report, but only when the source confirms it is unknown.",
  },
  "ODS-03": {
    means: "The CIP code is the federal classification of a program by field of study. A program without one cannot be reported by field, and every student in it inherits the gap.",
    handle: "This is a setup problem, fixed once in the program table by whoever maintains the catalog (usually the Registrar or the curriculum office), not student by student. Do not hard-code a CIP in the extract; the next report would miss it.",
  },
  "ODS-04": {
    means: "The same fact is stored twice: the course registrations and the term total. Full-time status, FTE and instructional activity all rest on credits, so if the two disagree, one of them is stale or counts a status the other leaves out.",
    handle: "Open the student's registrations and work out which side is right. A stale total is a refresh or derivation problem for IT; a wrong registration belongs to the Registrar. Fix that side and rerun; do not pick the number that makes the report balance.",
  },
  "ODS-05": {
    means: "Full-time is a rule on credits: 12 or more for an undergraduate, 9 or more for a graduate student. A mismatch means the stored full-time flag and the credits tell different stories.",
    handle: "For the surveys, derive full-time from credits the same way every time, and raise the stored flag with the Registrar. It is a warning because an institution can have its own reasons for treating a student as full-time; confirm the reason and note it.",
  },
  "E12-01": {
    means: "IPEDS puts every student in exactly one of nine race/ethnicity categories, and unknown is one of the nine. A code outside the range lands in no column, so the parts stop adding up to the total.",
    handle: "Look at what the student reported and at the rule that rolls it up into the IPEDS category. If the rule missed a combination, that is our logic: fix the SQL. If the source value is bad, send it to the office that collects it (usually Admissions). Report unknown only when the source really is blank. Never assign a category to make the edit pass. Here the two students are held out of Part A until it is settled.",
  },
  "E12-02": {
    means: "A balance check: Part A plus the students of unknown sex must equal the unduplicated headcount. If it does not, someone was counted twice or dropped, usually a student who changed level or status during the year and landed on two lines.",
    handle: "This is an error in our own queries, not in the source data, so nothing goes back to another office. List the students who fall on more than one line or on none, correct the rule that assigns the line so each student is placed once, as the survey instructions define it, and rerun.",
  },
  "E12-03": {
    means: "Distance-education students are a subset of the students on the same line. More distance students than students means the two parts were built from different populations.",
    handle: "Our logic again. Build Part C from the same student list as Part A, so it can only ever be a part of it, then rerun. Do not trim the Part C number to fit.",
  },
  "E12-04": {
    means: "College Credit Plus is Ohio's dual-enrollment program: high school students taking college courses. A student flagged CCP but not classified as high school contradicts itself, and the high school counts on the survey depend on which one is right.",
    handle: "Read the rest of the record: class level, program, admission type and age show which value is wrong. Send it to the office that owns the flag (usually Admissions or the Registrar) to correct in Banner, keep the student out of the affected counts until then, rerun, and note what was done. Do not flip the flag in the extract or drop the student.",
  },
  "E12-05": {
    means: "Unknown is a valid answer, but a large share points to a collection problem and makes every race/ethnicity breakdown less useful.",
    handle: "There is nothing to fix in the file. Compare with earlier years; if the share jumped, find out why (a changed application form, a load that dropped the field) and work with Admissions on collection. Be ready to explain it when the survey asks. Never reassign unknowns to other categories.",
  },
  "E12-06": {
    means: "A reasonableness check. Credit hours and headcount describe the same students over the same year, so the average should be plausible. An odd average usually means one side counts a different population: a missing term, or hours at the wrong level.",
    handle: "Check that every term is in both figures and compare with last year. If the number is real, for example a large part-time or high school population, say so in the explanation. Change the data only if you find an actual mistake.",
  },
  "E12-07": {
    means: "High school students are non-degree undergraduates, so their count cannot exceed the non-degree lines they sit on.",
    handle: "Our logic. Either the high school count includes students who were placed on degree-seeking lines, or the flags disagree with the line assignment. Find those students, settle which is right at the source if a flag is wrong, and rerun.",
  },
  "HEI-01": {
    means: "The SN file is fixed width: every field sits in exact columns. An identifier one character too long pushes every later field one column to the right, so the whole record is misread.",
    handle: "Find out why it is long: usually a stray character typed into the source. The office that owns the ID (usually the Registrar) corrects it in Banner. Never truncate it in the extract; a shortened ID can become another student's ID. The record stays out of the file until it is fixed.",
  },
  "HEI-02": {
    means: "Student Rank must be one of HEI's codes and must agree with the admission area. A class code with no HEI equivalent is either an invalid code in Banner or a valid one the mapping table does not know yet.",
    handle: "Decide which. If the code is valid at the institution but unmapped, add the mapping (our fix: document it and check it against the HEI code table). If the code itself is wrong, the Registrar corrects it. Do not default the student to a rank.",
  },
  "HEI-03": {
    means: "GPA is quality points divided by GPA hours, so the three fields must agree. Points with zero hours cannot happen; it usually comes from converted or partly loaded academic history.",
    handle: "Look at the student's course history. If we compute these fields, fix the derivation; if the stored history is wrong, it goes to the Registrar. Do not zero out the points to make the edit pass.",
  },
  "HEI-04": {
    means: "Passing a course earns hours, so hours earned cannot be negative and should not sit far below the GPA hours.",
    handle: "Check for repeated courses and transfer credit, which legitimately move these numbers. What is left is an academic history problem for the Registrar.",
  },
  "HEI-05": {
    means: "The state funds instruction for eligible students, so this edit has money and an audit behind it. A non-resident marked subsidy eligible would claim support for a student the state does not fund.",
    handle: "Residency is decided by the residency officer or the Registrar, not by the analyst. Find which field is wrong, have it corrected at the source, and rerun. Exceptions exist; confirm them in the HEI documentation and never set eligibility in the extract.",
  },
  "HEI-06": {
    means: "A reasonableness warning from the state: a file where half or more of the students are non-residents is unusual for a public university.",
    handle: "If it is true, explain it. If not, look for a coding default, such as a blank residency loading as non-resident, and have the source corrected.",
  },
  "HEI-07": {
    means: "SE says who the student is; SN says what the student did this term. HEI loads SE first and rejects an SN record for a student it has not met.",
    handle: "A process problem on our side. Build both files from the same list of students and submit SE first. If a student is missing from SE because the demographics are incomplete, that part is fixed at the source.",
  },
  "HEI-08": {
    means: "Catches typing errors: a wrong century, month and day swapped, a placeholder date. Ages outside 12 to 90 are possible but rare.",
    handle: "Have Admissions or the Registrar check the date against the application. A real 13-year-old or 88-year-old stays as it is: verify, do not change. If the date is truly unknown, HEI has an unknown value for it.",
  },
};

/** The check a kind of planted defect belongs to. */
export const DEFECT_CHECK: Record<string, string> = {
  "ipeds-race": "E12-01", "ipeds-dual": "E12-04", "hei-gpa": "HEI-03", "hei-rank": "HEI-02", "hei-width": "HEI-01",
};

/** Hover text for one check: what it means, then how to deal with it. */
export function checkTip(id: string): string | undefined {
  const g = CHECK_GUIDE[id];
  return g ? `${g.means}\n\nHow to deal with it: ${g.handle}` : undefined;
}

// ============================================================ Data Dictionary and SQL views
export const DICT_HINTS = {
  tables: "Stored data: the ODS-shaped tables the generator fills. The number beside each is its row count.",
  views: "Saved queries that derive the survey values from the tables. Nothing is stored; the rows are worked out when the view is read.",
  columnsToggle: "Show or hide the column list: each column's name, data type and key. It closes by itself once the database is loaded, to keep the page short.",
  column: "The column's name, following the Ellucian ODS reporting views.",
  type: "The data type the database stores.",
  key: "PK: part of the primary key, the columns that together identify one row. Not null: a value is required.",
};

export const SQL_HINTS = {
  scripts: "The numbered SQL files, run in this order by the build. Hover a name for what the script does.",
};

// ============================================================ Data Flow view
/**
 * The web site a box or an arrow refers to, keyed by node id or "from>to".
 * Shown under the hover text; clicking the box or arrow opens it in a new tab.
 */
export const FLOW_URLS: Record<string, string> = {
  nces: "https://surveys.nces.ed.gov/ipeds/",
  "kvFile>nces": "https://surveys.nces.ed.gov/ipeds/",
  "checks>kvFile": "https://surveys.nces.ed.gov/ipeds/public/survey-materials/index",
  portal: "https://highered.ohio.gov/data-reports/hei-system",
  "heiFiles>portal": "https://highered.ohio.gov/data-reports/hei-system",
  "checks>heiFiles": "https://highered.ohio.gov/data-reports/hei-system/hei-file-doc/hei-enrollment/hei-sn",
  published: "https://nces.ed.gov/ipeds/use-the-data",
  "nces>published": "https://nces.ed.gov/ipeds/use-the-data",
  state: "https://highered.ohio.gov/",
  "portal>state": "https://highered.ohio.gov/",
};

export const FLOW_HINTS = {
  calendar:
    "Every dated piece of work the diagram implies, on one twelve-month timeline. The year runs August to July because that is the IPEDS collection year. A bar is a window of time; a diamond is a single date. The vertical line is today.",
  card:
    "The whole reporting cycle on one screen, left to right: where the records start, each process that reshapes them, and where the results are sent. Hover a box for what happens there, or an arrow for what moves along it and in which format; click a box to open the table, script, file or tab it stands for.",
  stages: {
    source: "Where the records are first entered.",
    store: "A copy reorganised for reporting, so reports do not query the live system.",
    prepare: "Rules applied once, so every report downstream uses the same values.",
    shape: "SQL views that turn student records into the rows each output needs.",
    check: "Rules that must hold before anything leaves the building.",
    write: "The files, in the exact layout each agency accepts.",
    submit: "Where each file is sent.",
    after: "What the receiving agency does with it. Outside the sandbox.",
  } as Record<string, string>,
  /** When each box happens. Appended to the box's hover. "Inference" marks general practice, which varies by institution. */
  when: {
    banner: "Follows the academic calendar each term: registration opens, classes start, add/drop ends, census, withdrawal deadline, grades, degrees conferred. Census is the date reporting freezes on; Ohio state files use the 15th day of term. Each institution sets its own census rule.",
    ods: "Inference: reloaded from the student system on a schedule, usually overnight, so today's counts can differ from yesterday's. Frozen into point-in-time (snapshot) tables at set moments, typically census and end of term. How often, and when, varies by institution.",
    derive: "No schedule of their own. Views are computed when queried, so they are as fresh as the last load of the data store.",
    dashQueries: "Inference: registration counts daily or weekly before a term, compared with the same day last year; the official headcount once per term at census.",
    dashboards: "Inference: an official census headcount each term, a preliminary fall headcount to the state in September, yearly products such as a fact book, and requests from deans and the provost as they come. Each office has its own products.",
    ipedsViews: "Run for the fall collection, September to October, once the 12-month year (July 1 to June 30) has ended.",
    heiViews: "Run each term before the HEI files are written, and again after every correction.",
    checks: "Run before every file is written, and re-run after each fix. A fix made in the student system is not visible here until the data store reloads.",
    held: "A loop, not a date: the owning office (registrar, admissions, financial aid) corrects the record, the data store reloads, the check runs again. It has to finish before the collection or the state deadline closes.",
    kvFile: "Written once the checks pass, inside the collection window. E12 (12-month Enrollment) is in the fall collection: September 16 to October 28, 2026 for the keyholder.",
    heiFiles: "Each term. The end-of-term SN (Student Enrollment) file waits for grades: it goes after the GPA capture date, 30 days after the term ends.",
    nces: "Three collections a year. For 2026-27: fall September 16 to October 28 (closed); winter December 9 to February 10; spring December 9 to April 7. Then the keyholder's lock and, about two weeks later, the coordinator's. Dates are from posted copies of the schedule; check them against NCES.",
    portal: "Each term, files in dependency order: SE (Student Entrance) before SN (Student Enrollment). Each file is loaded, its edit report read, errors fixed and the file reloaded until clean. The state sets the deadline for each term; they are not shown here.",
    published: "Roughly a year after submission as provisional data, and a year after that as final. Each institution also gets a Data Feedback Report comparing it with a peer group.",
    state: "Inference: course and degree completions from HEI feed SSI (State Share of Instruction), the state funding formula, on the state's yearly budget cycle. One Ohio institution lists degree and FTE projections for it as due in March.",
  } as Record<string, string>,
  /** One line per arrow, keyed "from>to": what moves along it, and in which format. */
  links: {
    "banner>ods":
      "Database to database, no file. A scheduled load copies Banner's records into the reporting tables. In the sandbox, the generator writes the tables straight into a SQLite database.",
    "ods>derive":
      "No file. SQL statements run inside the database and fill in the derived columns on the same tables.",
    "derive>dashQueries":
      "No file. Summary queries read the frozen tables and return counts.",
    "derive>ipedsViews":
      "No file. SQL views read the frozen tables and return one row per student for the 12-month year.",
    "derive>heiViews":
      "No file. SQL views read the frozen tables and return one row per student for the term.",
    "dashQueries>dashboards":
      "Query results, handed to whatever draws the charts. In the sandbox they are saved as a JSON file that this site reads.",
    "ipedsViews>checks":
      "Rows from the survey views, still inside the database, tested against the IPEDS rules.",
    "heiViews>checks":
      "Rows from the HEI views, still inside the database, tested against the HEI rules.",
    "checks>kvFile":
      "The cells that pass are written out as a file. IPEDS accepts three upload formats: fixed-length text, key-value pairs, or XML. The sandbox writes key-value pairs, one cell per line.",
    "checks>heiFiles":
      "The records that pass are written out as files. HEI takes fixed-width text with a header record, or CSV with the column names in the first row. The sandbox writes SN as fixed-width text and SE as CSV.",
    "kvFile>nces":
      "A person logs in to the IPEDS Data Collection System in a web browser and uploads the file, choosing its format: fixed length, key-value pair or XML. The other option is to type the numbers into the survey screens. Either way the system then runs its edits and the keyholder locks the survey.",
    "heiFiles>portal":
      "A person uploads the files through ODHE's HEI portal, as fixed-width text or CSV. Student Entrance goes first, because the enrollment records refer to it.",
    "nces>published":
      "Outside the sandbox. NCES releases what it collects as public data, first as provisional data and later as final.",
    "portal>state":
      "Outside the sandbox. ODHE loads the files into its HEI database, which feeds its published reports and the state funding formula.",
    "checks>held":
      "A list of the rows that failed an error-level rule. In the sandbox the HEI ones are saved as a CSV of held-back records.",
    "held>banner":
      "No file. The office that owns the data corrects it in Banner by hand, and the fix arrives with the next load.",
  } as Record<string, string>,
  nodes: {
    banner:
      "Banner is the student information system: admissions, registration, grades and awards are entered here by the offices that own them. In this sandbox a Python generator (tools/01_generate_ods.py) stands in for it and writes made-up records.",
    ods:
      "The Operational Data Store: Banner's data flattened into reporting tables such as PERSON_DETAIL, GOVERNMENT_STUDENT and STUDENT_COURSE, refreshed from the live system. Click to see every table in the Data Dictionary.",
    derive:
      "Run once after the load. Each term's enrollment is frozen on its census date, then three values are derived: the federal race/ethnicity category, cumulative GPA from hours and quality points, and each student's distance-education flags. Click to read 010_derive.sql.",
    ipedsViews:
      "Collapses a student's term rows into one row for the 12-month year, then counts students into the survey's Parts A to E. Click to read 020_ipeds_e12_views.sql.",
    heiViews:
      "Produces the field values for Ohio's Student Enrollment (SN) and Student Entrance (SE) records, one per student for the term. Click to read 030_hei_views.sql.",
    dashQueries:
      "Summary queries over the same frozen data: headcount, FTE, retention, and the mix by college, population and residency. Click to open the dashboard.",
    dashboards:
      "The internal audience: enrollment figures for campus decision makers. Built from the same data as the submissions, so the numbers agree. Click to open the dashboard.",
    checks:
      "Rules run across the ODS, the IPEDS survey and the HEI files before anything is written. An error stops a row from being sent; a warning needs an explanation. Click to see every rule and what it caught.",
    kvFile:
      "The IPEDS upload: a text file with one survey cell per line, written as KEY=VALUE pairs by tools/02_export_ipeds_e12.py. Click to see the file.",
    heiFiles:
      "The HEI submission: the SN file as fixed-width text with a header record, and the SE file as CSV, written by tools/03_export_hei.py. Click to see the records and their layout.",
    held:
      "Rows that fail an error-level check are left out of the file and listed. They go back to the office that owns the data to be corrected in the source system, then flow through again. They are never patched in the export. Click to see the failing rules.",
    nces:
      "The National Center for Education Statistics collects IPEDS through its Data Collection System. The file is imported there, NCES runs its own edits, and the institution's keyholder locks the survey. The sandbox stops at the file; nothing is submitted.",
    portal:
      "The Ohio Department of Higher Education receives HEI files through its portal. Student Entrance records must load before the enrollment records that refer to them. The sandbox stops at the files; nothing is submitted.",
    published:
      "Outside the sandbox. NCES publishes what institutions report as public IPEDS data, which is where comparison figures for colleges come from.",
    state:
      "Outside the sandbox. ODHE uses HEI data for its published statewide reports and for the State Share of Instruction, the formula that distributes state funding to public institutions.",
  } as Record<string, string>,
};

// ============================================================ In-memory database (Data Dictionary rows, SQL query box)
export const DB_HINTS = {
  load: "Downloads the compressed database once and opens it in this tab's memory, using SQLite compiled for the browser. After that, rows and queries are instant, and nothing is sent anywhere.",
  rows: "The actual records in the selected table or view, a page at a time. The page holds as many rows as fit the window, up to 25. For a view, the rows are worked out by its query as you look.",
  meaning: "What a coded value stands for, where the schema documents the code. Blank when the value is not a code.",
  findPerson: "Close this record and filter the grid to rows containing this person's id, to see their other rows in this table.",
  filter: "Type one or more words; the rows update as you type. Every word must be found: a plain word matches text in any column, and COLUMN=value matches one column exactly, for example 102954 or STUDENT_LEVEL=GR.",
  clear: "Empty the filter box and set the term back to All terms.",
  term: "Show only one term's rows. It combines with the filter box, so an id plus a term finds one student in one term.",
  runCard: "Type any SQL and run it against the same tables and views the submission files are built from. SQLite dialect.",
  run: "Run the query. Ctrl+Enter does the same from inside the box.",
  reset: "Queries can change this in-memory copy. This throws the changes away and reopens the original database.",
  presets: "Ready-made queries. Click one to put it in the box and run it.",
};

/** Ready-made queries for the SQL tab's query box. */
export const SQL_PRESETS: { label: string; tip: string; sql: string }[] = [
  {
    label: "Fall 2025 headcount",
    tip: "Census headcount and FTE by level and full/part-time status: the query behind the dashboard's first tiles.",
    sql: `SELECT STUDENT_LEVEL, CURRENT_TIME_STATUS,
       COUNT(*) AS STUDENTS,
       ROUND(SUM(CENSUS_FTE_1), 1) AS FTE
FROM GOVERNMENT_STUDENT
WHERE ACADEMIC_PERIOD = '202530'
  AND PRIMARY_PROGRAM_IND = 'Y'
  AND ENROLL_CENSUS_DATE1_IND = 'Y'
GROUP BY STUDENT_LEVEL, CURRENT_TIME_STATUS
ORDER BY STUDENT_LEVEL, CURRENT_TIME_STATUS;`,
  },
  {
    label: "Why unduplicate?",
    tip: "How many terms each student enrolled in during the IPEDS 12-month window. Most appear in more than one, which is why the survey counts people, not term rows.",
    sql: `SELECT TERMS_ENROLLED, COUNT(*) AS STUDENTS
FROM (SELECT g.PERSON_UID, COUNT(DISTINCT g.ACADEMIC_PERIOD) AS TERMS_ENROLLED
      FROM GOVERNMENT_STUDENT g
      JOIN ACADEMIC_PERIOD ap ON ap.ACADEMIC_PERIOD = g.ACADEMIC_PERIOD
      WHERE ap.IN_E12_PERIOD = 1
      GROUP BY g.PERSON_UID)
GROUP BY TERMS_ENROLLED
ORDER BY TERMS_ENROLLED;`,
  },
  {
    label: "IPEDS Part A by line",
    tip: "The Part A line totals, read straight from the survey view.",
    sql: `SELECT LINE, SUM(COUNT) AS STUDENTS
FROM v_e12_partA
GROUP BY LINE
ORDER BY LINE;`,
  },
  {
    label: "Planted defects",
    tip: "The seven mistakes written into the data on purpose, and the check each should trip.",
    sql: `SELECT * FROM DATA_DEFECT ORDER BY DEFECT_ID;`,
  },
  {
    label: "Registrations by delivery",
    tip: "Counted registrations and credit hours per term by how the section is taught. This join is what the distance-education flags are derived from.",
    sql: `SELECT sc.ACADEMIC_PERIOD, cs.INSTRUCTION_METHOD,
       COUNT(*) AS REGISTRATIONS,
       SUM(sc.COURSE_CREDITS) AS COURSE_CREDITS
FROM STUDENT_COURSE sc
JOIN COURSE_SECTION cs
  ON cs.ACADEMIC_PERIOD = sc.ACADEMIC_PERIOD
 AND cs.COURSE_REFERENCE_NUMBER = sc.COURSE_REFERENCE_NUMBER
WHERE sc.REGISTRATION_STATUS = 'RE'
GROUP BY sc.ACADEMIC_PERIOD, cs.INSTRUCTION_METHOD
ORDER BY sc.ACADEMIC_PERIOD, cs.INSTRUCTION_METHOD;`,
  },
];

export const MODEL_HINTS = {
  model:
    "The seven objects the database describes, and how one leads to the next. Each box shows the key column it adds, and how many there are in the sandbox. Hover a box or a line for more. \"1\" and \"many\" say how many rows on each side: one person has many student-terms. Three columns carry nearly every join: PERSON_UID (the person), ACADEMIC_PERIOD (the term code, such as 202530 for Fall 2025) and COURSE_REFERENCE_NUMBER (CRN, the section).",
  grid:
    "A grid of tables and views. Each column is one object at one grain, where grain means what a single row stands for. The top row is the tables the generator writes; the bottom row is the views the SQL scripts build on them. Anything in the same column joins on that column's key. An object with many small tables, such as the reference tables and the survey's own cells, has a row of its own underneath, with its tables side by side.",
  notes: "Open the longer explanation under the diagram: the three join columns, and how a join can quietly repeat rows. Grain is what one row stands for. Most wrong numbers in reporting come from counting at the wrong grain, or from a join that quietly repeats rows.",
  layers: {
    tables: "Tables: stored rows, written by the generator in the shape of an ODS (Operational Data Store, the reporting copy of a student system). Each declares a primary key, the columns that identify one row.",
    views: "Views: saved queries over the tables, written in the numbered SQL scripts. A view stores nothing and declares no key, so its grain has to be tested.",
  } as Record<string, string>,
};
