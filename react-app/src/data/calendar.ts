/**
 * The reporting year on one timeline, August 2026 to July 2027: every dated
 * piece of work the Data Flow diagram implies. `sure: true` means the date is
 * from a published schedule; false means it is general practice, a pattern
 * from last year, or another institution's schedule, and is drawn dashed.
 */
export type CalKind = "source" | "process" | "dest" | "output" | "outside";

export interface CalLane { id: string; title: string; sub: string; kind: CalKind; rows: number }

export interface CalItem {
  lane: string;
  row: number;
  label: string;
  /** ISO dates. A marker has only `from`. `tail` extends a bar with a lighter stretch (the coordinator's window). */
  from: string;
  to?: string;
  tail?: string;
  sure: boolean;
  what: string;
  when: string;
  source: string;
  /** Hash link to the tab that shows this work. */
  go?: string;
}

export const CAL_START = "2026-08-01";
export const CAL_END = "2027-08-01";

export const CAL_LANES: CalLane[] = [
  { id: "banner", title: "Academic calendar", sub: "Banner, the student system", kind: "source", rows: 2 },
  { id: "ods", title: "Data store", sub: "Reloads and snapshots", kind: "source", rows: 1 },
  { id: "campus", title: "Campus reporting", sub: "Dashboards, headcounts", kind: "process", rows: 2 },
  { id: "ipeds", title: "IPEDS", sub: "NCES collections", kind: "dest", rows: 2 },
  { id: "hei", title: "Ohio HEI", sub: "ODHE files and funding", kind: "output", rows: 2 },
  { id: "after", title: "Published data", sub: "What NCES releases", kind: "outside", rows: 2 },
];

const TERM_SRC = "Typical semester dates, patterned on one Ohio public university's published 2025-26 academic calendar moved forward a year. Replace them with your own institution's calendar.";
const CENSUS_SRC = "Ohio state reporting describes files as of the 15th day of autumn term. This institution's own census rule, and the exact day, are to confirm.";
const IPEDS_SRC = "Posted copies of the NCES 2026-27 data collection schedule (one institution's and two state agencies'). The NCES page itself could not be read; check it before quoting a date.";
const OTHER_OHIO = "Another Ohio public university's institutional research reporting schedule, which gives the month only. This institution's own deadlines are to confirm.";
const RELEASE_SRC = "The pattern of NCES release notices in 2026. The 2027 dates are not announced.";

export const CAL_ITEMS: CalItem[] = [
  // ---- Academic calendar
  { lane: "banner", row: 0, label: "", from: "2026-08-01", to: "2026-08-15", sure: false, what: "The end of the summer 2026 term.", when: "Classes and final exams end about mid-August.", source: TERM_SRC },
  { lane: "banner", row: 0, label: "Fall 2026 term", from: "2026-08-24", to: "2026-12-12", sure: false, what: "The fall term: registration, add/drop, census, withdrawal deadline, final exams, grades, degrees conferred.", when: "About August 24 to December 12, 2026.", source: TERM_SRC },
  { lane: "banner", row: 0, label: "Spring 2027 term", from: "2027-01-11", to: "2027-05-08", sure: false, what: "The spring term, with the same sequence of events as fall.", when: "About January 11 to May 8, 2027.", source: TERM_SRC },
  { lane: "banner", row: 0, label: "Summer 2027", from: "2027-05-17", to: "2027-08-01", sure: false, what: "The summer term, made of several shorter sessions.", when: "About May 17 to mid-August 2027.", source: TERM_SRC },
  { lane: "banner", row: 1, label: "Fall census", from: "2026-09-08", sure: false, what: "Census: the day enrollment is frozen for reporting. A student counts for the term if enrolled on this day.", when: "About the 15th day of the term, so near September 8, 2026.", source: CENSUS_SRC, go: "#/view/dashboard" },
  { lane: "banner", row: 1, label: "Grades, degrees", from: "2026-12-14", sure: false, what: "Fall grades are entered and fall degrees are conferred. End-of-term reporting cannot start until grades are in.", when: "The week after final exams, about December 14, 2026.", source: TERM_SRC },
  { lane: "banner", row: 1, label: "Spring census", from: "2027-01-25", sure: false, what: "Census for the spring term.", when: "About the 15th day of the term, so near January 25, 2027.", source: CENSUS_SRC, go: "#/view/dashboard" },
  { lane: "banner", row: 1, label: "Grades, degrees", from: "2027-05-10", sure: false, what: "Spring grades are entered and spring degrees are conferred. This closes the July-to-June year that Completions and 12-month Enrollment report.", when: "The week after final exams, about May 10, 2027.", source: TERM_SRC },

  // ---- Data store
  { lane: "ods", row: 0, label: "Reloaded from the student system on a schedule", from: "2026-08-01", to: "2027-08-01", sure: false, what: "The reporting data store is copied from the student system on a schedule, usually overnight, so a correction made today shows up tomorrow.", when: "All year. How often is to confirm.", source: "General practice for a reporting data store. Each institution sets its own schedule.", go: "#/view/dictionary" },

  // ---- Campus reporting
  { lane: "campus", row: 0, label: "Daily counts", from: "2026-08-03", to: "2026-09-08", sure: false, what: "Registration counts tracked day by day before and into the term, compared with the same day last year.", when: "The weeks before fall census.", source: "General institutional research practice. Each office has its own products.", go: "#/view/dashboard" },
  { lane: "campus", row: 0, label: "Daily counts", from: "2026-12-14", to: "2027-01-25", sure: false, what: "Registration counts tracked day by day before and into the spring term.", when: "The weeks before spring census.", source: "General institutional research practice. Each office has its own products.", go: "#/view/dashboard" },
  { lane: "campus", row: 1, label: "Official fall headcount", from: "2026-09-08", sure: false, what: "The official fall headcount, taken from the census snapshot. The same frozen rows later feed IPEDS Fall Enrollment and the HEI enrollment file.", when: "At fall census, near September 8, 2026.", source: CENSUS_SRC, go: "#/view/dashboard" },
  { lane: "campus", row: 1, label: "Official spring headcount", from: "2027-01-25", sure: false, what: "The official spring headcount, taken from the census snapshot.", when: "At spring census, near January 25, 2027.", source: CENSUS_SRC, go: "#/view/dashboard" },

  // ---- IPEDS
  { lane: "ipeds", row: 1, label: "Registration", from: "2026-08-19", to: "2026-09-09", sure: true, what: "The keyholder registers for the year and files Institutional Characteristics, Report Mapping and Institution Identification.", when: "August 19 to September 9, 2026.", source: IPEDS_SRC, go: "#/view/ipeds" },
  { lane: "ipeds", row: 0, label: "Fall collection", from: "2026-09-16", to: "2026-10-28", tail: "2026-11-12", sure: true, what: "Cost I, Completions and 12-month Enrollment (E12), the survey this sandbox builds.", when: "September 16 to October 28, 2026 for the keyholder; the coordinator's lock by November 12.", source: IPEDS_SRC, go: "#/view/ipeds" },
  { lane: "ipeds", row: 0, label: "Winter collection", from: "2026-12-09", to: "2027-02-10", tail: "2027-02-24", sure: true, what: "Cost II, Student Financial Aid, Graduation Rates, 200% Graduation Rates, Admissions and Outcome Measures.", when: "December 9, 2026 to February 10, 2027 for the keyholder; the coordinator's lock by February 24.", source: IPEDS_SRC, go: "#/view/ipeds" },
  { lane: "ipeds", row: 1, label: "Spring collection", from: "2026-12-09", to: "2027-04-07", tail: "2027-04-21", sure: true, what: "Fall Enrollment, Finance, Human Resources and the new Admissions and Consumer Transparency Supplement (ACTS).", when: "December 9, 2026 to April 7, 2027 for the keyholder; the coordinator's lock by April 21.", source: IPEDS_SRC, go: "#/view/ipeds" },

  // ---- Ohio HEI
  { lane: "hei", row: 0, label: "Summer files", from: "2026-09-14", sure: false, what: "End-of-term HEI files for summer 2026. The SN (Student Enrollment) file waits for grades.", when: "No earlier than the GPA capture date, 30 days after the term ends: about September 14, 2026. The state's deadline is not known here.", source: "The 30-day rule is from the HEI Student Enrollment file description. The date is worked out from the approximate term end.", go: "#/view/hei" },
  { lane: "hei", row: 0, label: "Fall files", from: "2027-01-11", sure: false, what: "End-of-term HEI files for fall 2026, in dependency order: SE (Student Entrance) before SN (Student Enrollment), then course enrollment and degrees.", when: "No earlier than 30 days after the term ends: about January 11, 2027. The state's deadline is not known here.", source: "The 30-day rule is from the HEI Student Enrollment file description. The date is worked out from the approximate term end.", go: "#/view/hei" },
  { lane: "hei", row: 0, label: "Spring files", from: "2027-06-07", sure: false, what: "End-of-term HEI files for spring 2027.", when: "No earlier than 30 days after the term ends: about June 7, 2027. The state's deadline is not known here.", source: "The 30-day rule is from the HEI Student Enrollment file description. The date is worked out from the approximate term end.", go: "#/view/hei" },
  { lane: "hei", row: 1, label: "Enrollment", from: "2026-08-01", to: "2026-08-31", sure: false, what: "Spring-term enrollment files submitted to HEI.", when: "August.", source: OTHER_OHIO, go: "#/view/hei" },
  { lane: "hei", row: 1, label: "Programs", from: "2026-09-01", to: "2026-09-30", sure: false, what: "The Academic Programs (AP) file, financial budget data, and a preliminary fall enrollment headcount to ODHE (Ohio Department of Higher Education).", when: "September.", source: OTHER_OHIO, go: "#/view/hei" },
  { lane: "hei", row: 1, label: "SSI projections", from: "2027-03-01", to: "2027-03-31", sure: false, what: "Degree and FTE (full-time equivalent) projections for SSI (State Share of Instruction), the formula that distributes state funding.", when: "March.", source: OTHER_OHIO },
  { lane: "hei", row: 1, label: "Fees inventory", from: "2027-06-01", to: "2027-07-31", sure: false, what: "The fees inventory file submitted to HEI.", when: "June to July.", source: OTHER_OHIO },

  // ---- Published data
  { lane: "after", row: 0, label: "Provisional data released", from: "2026-08-03", sure: true, what: "NCES released the provisional data from the fall 2025 collection, about ten months after that collection closed.", when: "August 3, 2026.", source: "An NCES 'This Week in IPEDS' notice." },
  { lane: "after", row: 0, label: "Provisional and final release", from: "2027-01-06", sure: false, what: "NCES releases provisional data from one spring collection together with final data from the spring collection before it.", when: "Early January, if 2027 follows 2026, when this happened on January 6.", source: RELEASE_SRC },
  { lane: "after", row: 1, label: "Data Feedback Report", from: "2027-01-20", sure: false, what: "Each institution is told its Data Feedback Report is ready: its own figures set against a peer group.", when: "Late January, if 2027 follows 2026, when notices went out on January 20.", source: RELEASE_SRC },
];
