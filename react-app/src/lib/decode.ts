import { AWARD_LABEL, CLASS_LABEL, METHOD_LABEL, POP_LABEL, RACE_LABEL, RES_LABEL, TERM_LABEL } from "./format";
import type { Cell } from "./db";

/**
 * Plain-English meanings for coded values, keyed by column name, for the row
 * detail dialog. Only codes the schema or the generator documents are listed
 * (tools/sql/001_schema.sql); anything else is shown as stored, with no guess.
 */
const YES_NO: Record<string, string> = { Y: "Yes", N: "No" };
const LEVEL: Record<string, string> = { UG: "Undergraduate", GR: "Graduate" };

const BY_COLUMN: Record<string, Record<string, string>> = {
  ACADEMIC_PERIOD: TERM_LABEL,
  STUDENT_LEVEL: LEVEL,
  COURSE_LEVEL: LEVEL,
  STUDENT_CLASSIFICATION: CLASS_LABEL,
  STUDENT_CLASSIFICATION_BOAP: CLASS_LABEL,
  STUDENT_POPULATION: POP_LABEL,
  ADMISSIONS_POPULATION: POP_LABEL,
  CURRENT_TIME_STATUS: { FT: "Full-time", PT: "Part-time" },
  RESIDENCY: RES_LABEL,
  PRIM_ETHNICITY_CATEGORY: RACE_LABEL as unknown as Record<string, string>,
  GENDER: { M: "Man", F: "Woman", N: "Not on record" },
  CITIZENSHIP_TYPE: { C: "U.S. citizen", P: "Permanent resident", NR: "Nonresident" },
  INSTRUCTION_METHOD: METHOD_LABEL,
  AWARD_CATEGORY: AWARD_LABEL,
  REGISTRATION_STATUS: { RE: "Registered (counted)", RW: "Withdrawn", DD: "Dropped" },
  ENROLLMENT_STATUS: { EL: "Eligible", WD: "Withdrawn" },
  LIVING_ARRANGEMENT: { L: "Lives on campus", D: "Does not live on campus", U: "Unknown" },
  HEI_ADMISSION_AREA: { HGH: "High school", UND: "Undergraduate", GRD: "Graduate", NDG: "Non-degree graduate", PRO: "Professional" },
  HEI_SUBSIDY_ELIGIBILITY: { EL: "Eligible for state subsidy", IO: "Ineligible, other", IA: "Ineligible, account not cleared" },
  HEI_TERM: { AU: "Autumn", SP: "Spring", SM: "Summer" },
};

/** The meaning of one stored value, or null when the column is not coded (or the code is not documented). */
export function decode(column: string, value: Cell): string | null {
  if (value == null || value instanceof Uint8Array) return null;
  const key = String(value);
  const map = BY_COLUMN[column] ?? (/_IND$/.test(column) ? YES_NO : undefined);
  return map?.[key] ?? null;
}
