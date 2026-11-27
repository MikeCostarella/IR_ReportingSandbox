export const fmtInt = (n: number | null | undefined): string => (n == null ? "—" : n.toLocaleString("en-US"));
export const fmtNum = (n: number | null | undefined, d = 1): string =>
  n == null ? "—" : n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtPct = (num: number, den: number, d = 1): string => (den ? `${((100 * num) / den).toFixed(d)}%` : "—");

export const TERM_LABEL: Record<string, string> = {
  "202430": "Fall 2024", "202510": "Spring 2025", "202520": "Summer 2025", "202530": "Fall 2025", "202610": "Spring 2026",
};

export const RACE_LABEL: Record<number, string> = {
  1: "Nonresident alien", 2: "Hispanic/Latino", 3: "American Indian or Alaska Native", 4: "Asian",
  5: "Black or African American", 6: "Native Hawaiian or Other Pacific Islander", 7: "White",
  8: "Two or more races", 9: "Race and ethnicity unknown",
};
export const RACE_SHORT: Record<number, string> = {
  1: "Nonresident", 2: "Hispanic", 3: "Am. Indian", 4: "Asian", 5: "Black", 6: "Pac. Islander", 7: "White", 8: "Two+", 9: "Unknown",
};
export const POP_LABEL: Record<string, string> = {
  F: "First-time", T: "Transfer-in", C: "Continuing", R: "Readmit", N: "Non-degree", H: "High school (CCP)",
};
export const CLASS_LABEL: Record<string, string> = {
  FR: "Freshman", SO: "Sophomore", JR: "Junior", SR: "Senior", MA: "Master's", DR: "Doctoral", HS: "High school", ND: "Non-degree", XX: "Invalid",
};
export const RES_LABEL: Record<string, string> = { I: "In-state", O: "Out-of-state", N: "Nonresident alien" };
export const METHOD_LABEL: Record<string, string> = { TR: "In person", OL: "Online", HY: "Hybrid" };
export const AWARD_LABEL: Record<string, string> = { "03": "Associate", "05": "Bachelor's", "07": "Master's", "17": "Doctoral (research)" };
