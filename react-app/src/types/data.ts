// Shapes of the JSON files produced by tools/build-data.py (public/data/*.json).

export interface Manifest {
  built: string;
  files: string[];
  e12File: string;
  snFile: string;
  seFile: string;
  rejectsFile: string;
  /** The whole database, gzipped, for the in-browser SQLite engine (see lib/db.ts). */
  dbFile?: string;
  dbBytes?: number;
  dbGzBytes?: number;
}

export interface TermRow {
  ACADEMIC_PERIOD: string;
  ACADEMIC_PERIOD_DESC: string;
  ACADEMIC_YEAR: string;
  HEI_YEAR: number;
  HEI_TERM: string;
  START_DATE: string;
  END_DATE: string;
  IN_E12_PERIOD: number;
  CENSUS_DATE: string | null;
  FROZEN_IND: string | null;
  FROZEN_AT: string | null;
}

export interface Dashboard {
  generated: string;
  institution: { UNITID: number; HEI_INSTITUTION: string; HEI_CAMPUS: string; NAME: string; CITY: string; STATE_PROVINCE: string };
  terms: TermRow[];
  headcount: { ACADEMIC_PERIOD: string; STUDENT_LEVEL: "UG" | "GR"; CURRENT_TIME_STATUS: "FT" | "PT"; N: number; FTE: number; CREDITS: number }[];
  byCollege: { ACADEMIC_PERIOD: string; COLLEGE: string; COLLEGE_DESC: string; STUDENT_LEVEL: string; N: number }[];
  byProgram: { PROGRAM: string; PROGRAM_DESC: string; COLLEGE: string; STUDENT_LEVEL: string; DEGREE: string; CIP: string; FALL_2025: number; FALL_2024: number; FALL_2025_FT: number; GPA_F25: number | null }[];
  demographics: { ACADEMIC_PERIOD: string; RACE: number | null; RACE_DESC: string | null; GENDER: string; N: number }[];
  population: { ACADEMIC_PERIOD: string; STUDENT_POPULATION: string; N: number }[];
  residency: { ACADEMIC_PERIOD: string; RESIDENCY: string; N: number }[];
  counties: { COUNTY: string; STATE_PROVINCE: string; N: number }[];
  distanceEd: { ACADEMIC_PERIOD: string; EXCLUSIVE: number; SOME: number; NONE_: number }[];
  classification: { ACADEMIC_PERIOD: string; STUDENT_CLASSIFICATION: string; N: number }[];
  awards: { ACADEMIC_PERIOD: string; AWARD_CATEGORY: string; DEGREE: string; N: number }[];
  sections: { ACADEMIC_PERIOD: string; INSTRUCTION_METHOD: string; COURSE_LEVEL: string; SECTIONS: number; CREDITS: number }[];
  retention: { COHORT: number; RETAINED: number };
  tableCounts: Record<string, number>;
}

export interface E12Cell { UNITID: number; SURVSECT: string; PART: string; LINE?: number; RACE?: number; SEX?: number; COUNT?: number }

export interface E12 {
  generated: string;
  survey: string;
  unitid: number;
  file: string;
  lineCount: number;
  unduplicatedHeadcount: number;
  partATotal: number;
  partA: {
    byLine: { line: number; label: string; count: number }[];
    byRace: { race: number; label: string; count: number }[];
    bySex: { sex: number; label: string; count: number }[];
    cells: E12Cell[];
  };
  partB: { CREDHRSU: number; CONTHRS: number; CREDHRSG: number; RDOCFTE: number };
  partC: { LINE: number; ENROLL_EXCLUSIVE: number; ENROLL_SOME: number; label: string }[];
  partD: { FYSEXUG: number; FYSEXG: number };
  partE: { cells: E12Cell[]; total: number };
  partF: { ENROLLHS: number; ENROLLHS_WITHIN: number; ENROLLHS_OUTSIDE: number };
  heldBack: Record<string, unknown>[];
  keyValueLines: string[];
  keys: Record<string, string[]>;
}

export interface HeiLayoutField { name: string; start: number; length: number; end: number; kind: string; justify: string; domain: string[] | null }

export interface Hei {
  generated: string;
  institution: string;
  campus: string;
  institutionName: string;
  year: number;
  term: string;
  termLabel: string;
  sn: {
    file: string; header: string; recordLength: number; records: number; candidates: number; rejected: number;
    layout: HeiLayoutField[]; sample: string[];
    rejects: { STUDENT_IDENTIFIER: string; PERSON_UID: number; problems: string[]; record: Record<string, string | number> }[];
    byRank: { code: string; count: number }[]; byResidency: { code: string; count: number }[];
    bySubsidy: { code: string; count: number }[]; byLiving: { code: string; count: number }[]; bySpecial: { code: string; count: number }[];
  };
  se: { file: string; records: number; columns: string[]; sample: (string | number)[][]; byAdmissionArea: { code: string; count: number }[] };
  codes: Record<string, Record<string, string>>;
  rejectsFile: string;
}

export interface Check {
  id: string; scope: "ods" | "ipeds" | "hei"; severity: "error" | "warning"; title: string; rule: string;
  status: "pass" | "warn" | "fail"; count: number; sample: Record<string, unknown>[]; measured: Record<string, unknown>;
}

export interface Validation {
  generated: string; heiTerm: string; e12Window: string;
  summary: { checks: number; errors: number; warnings: number; passed: number; rowsFlagged: number; plantedDefects: number; plantedCaught: number };
  checks: Check[];
  plantedDefects: { DEFECT_ID: number; PERSON_UID: number; ACADEMIC_PERIOD: string; KIND: string; DESCRIPTION: string; EXPECTED_CATCH: string; caught: boolean }[];
}

export interface Dictionary {
  objects: { name: string; kind: "table" | "view"; rows: number; description: string; columns: { name: string; type: string; pk: boolean; notnull: boolean }[] }[];
}

export interface SqlCatalog { files: { name: string; text: string }[] }

/** object_model.json: the Object Model tab. Written by tools/07_build_object_model.py. */
export interface ObjectModelTable {
  layer: string; object: string; table: string; name: string; columns: number; keys: string[]; note: string;
  preview: { state: "rows" | "empty"; total: number; ncols: number; cols: string[]; rows: (string | null)[][] };
  /** Do the key columns identify one row? Rows against distinct keys, in the generated data. */
  key: { state: "unique" | "duplicates" | "empty"; rows: number; distinct: number; declared: boolean };
}

/** One box of the diagram: an object at one grain. */
export interface ObjectModelBox {
  id: string; title: string; sub: string; x: number; y: number; w: number; h: number;
  gridObject: string; noun: string; nouns: string; countedIn: string; key: string; desc: string;
  /** Distinct keys in the table it is counted in. */
  count: number | null;
  /** Full names of the grid's tables at this grain. */
  tables: string[];
}

/** One line of the diagram: one of `parent` has many of `child`. */
export interface ObjectModelLink {
  id: string; parent: string; child: string; on: string[]; parentTable: string; childTable: string; sql: string;
  stats: { parents: number; withChildren: number; childRows: number; avg: number | null; min: number; max: number; orphans: number } | null;
  orient: "h" | "v"; start: string; end: string;
  x1?: number; x2?: number; y?: number; x?: number; y1?: number; y2?: number;
}

/** object_model.json, written by tools/06_build_object_model.py. */
export interface ObjectModel {
  built: string; shown: number; inDatabase: number;
  objects: { id: string; name: string; key: string; desc: string }[];
  layers: { id: string; name: string; desc: string }[];
  tables: ObjectModelTable[];
  diagram: { viewBox: string; boxes: ObjectModelBox[]; links: ObjectModelLink[] };
  modelNoteHtml: string; notesHtml: string;
}
