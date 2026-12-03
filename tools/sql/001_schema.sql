-- 001_schema.sql — ODS-shaped reporting tables for the IR Reporting Sandbox.
--
-- These tables are modelled on the Ellucian Banner Operational Data Store
-- (ODS) reporting views that an institutional-research office queries. Five
-- carry real view names (PERSON_DETAIL, GOVERNMENT_STUDENT, ENROLLMENT,
-- STUDENT_COURSE, ACADEMIC_OUTCOME) with a few of the real columns each; the
-- rest are sandbox stand-ins. See Known simplifications in the README.
--   PERSON_DETAIL        one row per person (demographics, address)
--   GOVERNMENT_STUDENT   one row per person per academic period per primary
--                        program — the ODS view built for IPEDS reporting
--   ENROLLMENT           one row per person per academic period enrolled
--   COURSE_SECTION       one row per CRN per academic period (stand-in)
--   STUDENT_COURSE       one row per registration (person x CRN)
--   ACADEMIC_OUTCOME     one row per award conferred
--   CENSUS_SNAPSHOT      the institution's frozen census points per term (stand-in)
--
-- Most column names on the five real views follow the ODS data dictionary
-- (e.g. PRIM_ETHNICITY_CATEGORY, CURRENT_TIME_STATUS, PROGRAM_CLASSIFICATION).
-- Everything in these tables is synthetic.
--
-- Rerunnable: drops and recreates.

PRAGMA foreign_keys = ON;

DROP VIEW  IF EXISTS v_e12_partA;
DROP VIEW  IF EXISTS v_e12_partB;
DROP VIEW  IF EXISTS v_e12_partC;
DROP VIEW  IF EXISTS v_e12_partD;
DROP VIEW  IF EXISTS v_e12_partE;
DROP VIEW  IF EXISTS v_e12_student;
DROP VIEW  IF EXISTS v_hei_sn;
DROP VIEW  IF EXISTS v_hei_se;
DROP TABLE IF EXISTS STUDENT_COURSE;
DROP TABLE IF EXISTS COURSE_SECTION;
DROP TABLE IF EXISTS ACADEMIC_OUTCOME;
DROP TABLE IF EXISTS GOVERNMENT_STUDENT;
DROP TABLE IF EXISTS ENROLLMENT;
DROP TABLE IF EXISTS PERSON_DETAIL;
DROP TABLE IF EXISTS ACADEMIC_PERIOD;
DROP TABLE IF EXISTS CENSUS_SNAPSHOT;
DROP TABLE IF EXISTS PROGRAM;
DROP TABLE IF EXISTS INSTITUTION;

CREATE TABLE INSTITUTION (
  UNITID            INTEGER PRIMARY KEY,       -- IPEDS unit id (999999 = test)
  HEI_INSTITUTION   TEXT NOT NULL,             -- HEI institution code (4 alpha)
  HEI_CAMPUS        TEXT NOT NULL,             -- HEI campus code (4 alpha)
  NAME              TEXT NOT NULL,
  CITY              TEXT NOT NULL,
  STATE_PROVINCE    TEXT NOT NULL
);

CREATE TABLE ACADEMIC_PERIOD (
  ACADEMIC_PERIOD       TEXT PRIMARY KEY,      -- Banner term code, e.g. 202530
  ACADEMIC_PERIOD_DESC  TEXT NOT NULL,         -- 'Fall 2025'
  ACADEMIC_YEAR         TEXT NOT NULL,         -- '2526'
  HEI_YEAR              INTEGER NOT NULL,      -- 2025
  HEI_TERM              TEXT NOT NULL,         -- AU / SP / SM
  START_DATE            TEXT NOT NULL,
  END_DATE              TEXT NOT NULL,
  IN_E12_PERIOD         INTEGER NOT NULL       -- 1 if inside the 12-month window
);

CREATE TABLE CENSUS_SNAPSHOT (
  ACADEMIC_PERIOD   TEXT PRIMARY KEY REFERENCES ACADEMIC_PERIOD(ACADEMIC_PERIOD),
  CENSUS_DATE       TEXT NOT NULL,             -- 14th day / HEI capture date
  FROZEN_IND        TEXT NOT NULL CHECK (FROZEN_IND IN ('Y','N')),
  FROZEN_AT         TEXT,
  FROZEN_BY         TEXT
);

CREATE TABLE PROGRAM (
  PROGRAM                 TEXT PRIMARY KEY,    -- Banner program code, e.g. BS-CSIS
  PROGRAM_DESC            TEXT NOT NULL,
  STUDENT_LEVEL           TEXT NOT NULL CHECK (STUDENT_LEVEL IN ('UG','GR')),
  DEGREE                  TEXT NOT NULL,       -- BS, BA, AAS, MS, MBA, PHD, ND
  COLLEGE                 TEXT NOT NULL,
  COLLEGE_DESC            TEXT NOT NULL,
  DEPARTMENT              TEXT NOT NULL,
  MAJOR                   TEXT NOT NULL,
  MAJOR_DESC              TEXT NOT NULL,
  PROGRAM_CLASSIFICATION  TEXT NOT NULL,       -- CIP 2020 six-digit, e.g. 11.0101
  HEI_PROGRAM_CODE        TEXT NOT NULL,       -- HEI Academic Program code (<=15)
  HEI_SUBJECT_CODE        TEXT NOT NULL,       -- HEI Subject code (6) = CIP w/o dot
  DEGREE_SEEKING_IND      TEXT NOT NULL CHECK (DEGREE_SEEKING_IND IN ('Y','N'))
);

CREATE TABLE PERSON_DETAIL (
  PERSON_UID                     INTEGER PRIMARY KEY,
  ID                             TEXT NOT NULL UNIQUE,   -- external student id (M########)
  LAST_NAME                      TEXT NOT NULL,
  FIRST_NAME                     TEXT NOT NULL,
  BIRTH_DATE                     TEXT NOT NULL,          -- YYYY-MM-DD
  GENDER                         TEXT NOT NULL CHECK (GENDER IN ('M','F','N')),
  HISPANIC_LATINO_ETHNICITY_IND  TEXT NOT NULL CHECK (HISPANIC_LATINO_ETHNICITY_IND IN ('Y','N','U')),
  RACE_AMERICAN_INDIAN_IND       TEXT NOT NULL CHECK (RACE_AMERICAN_INDIAN_IND IN ('Y','N')),
  RACE_ASIAN_IND                 TEXT NOT NULL CHECK (RACE_ASIAN_IND IN ('Y','N')),
  RACE_BLACK_IND                 TEXT NOT NULL CHECK (RACE_BLACK_IND IN ('Y','N')),
  RACE_PACIFIC_ISLANDER_IND      TEXT NOT NULL CHECK (RACE_PACIFIC_ISLANDER_IND IN ('Y','N')),
  RACE_WHITE_IND                 TEXT NOT NULL CHECK (RACE_WHITE_IND IN ('Y','N')),
  RACE_COUNT                     INTEGER NOT NULL,
  CITIZENSHIP_TYPE               TEXT NOT NULL CHECK (CITIZENSHIP_TYPE IN ('C','P','NR')), -- citizen / permanent resident / nonresident
  NATION_OF_CITIZENSHIP          TEXT NOT NULL,          -- ISO-ish 2 char
  STATE_PROVINCE                 TEXT NOT NULL,
  COUNTY                         TEXT NOT NULL,          -- Ohio county name or ''
  POSTAL_CODE                    TEXT NOT NULL,
  HS_GRAD_YEAR                   INTEGER,                -- NULL when still in high school
  FIRST_GENERATION_IND           TEXT NOT NULL CHECK (FIRST_GENERATION_IND IN ('Y','N','U'))
);

CREATE TABLE ENROLLMENT (
  PERSON_UID            INTEGER NOT NULL REFERENCES PERSON_DETAIL(PERSON_UID),
  ACADEMIC_PERIOD       TEXT NOT NULL REFERENCES ACADEMIC_PERIOD(ACADEMIC_PERIOD),
  ENROLLMENT_STATUS     TEXT NOT NULL,          -- EL eligible, WD withdrawn
  ENROLLED_IND          TEXT NOT NULL CHECK (ENROLLED_IND IN ('Y','N')),
  CURRENT_TIME_STATUS   TEXT NOT NULL CHECK (CURRENT_TIME_STATUS IN ('FT','PT')),
  TOTAL_CREDITS         REAL NOT NULL,
  ENROLLMENT_ADD_DATE   TEXT NOT NULL,
  ENROLL_CENSUS_DATE1_IND TEXT NOT NULL CHECK (ENROLL_CENSUS_DATE1_IND IN ('Y','N')), -- enrolled in at least one course on the first census date
  PRIMARY KEY (PERSON_UID, ACADEMIC_PERIOD)
);

CREATE TABLE GOVERNMENT_STUDENT (
  PERSON_UID                 INTEGER NOT NULL REFERENCES PERSON_DETAIL(PERSON_UID),
  ACADEMIC_PERIOD            TEXT NOT NULL REFERENCES ACADEMIC_PERIOD(ACADEMIC_PERIOD),
  PROGRAM_NUMBER             TEXT NOT NULL DEFAULT '1',
  PRIMARY_PROGRAM_IND        TEXT NOT NULL CHECK (PRIMARY_PROGRAM_IND IN ('Y','N')),
  STUDENT_LEVEL              TEXT NOT NULL CHECK (STUDENT_LEVEL IN ('UG','GR')),
  STUDENT_CLASSIFICATION     TEXT NOT NULL,      -- FR SO JR SR | MA DR | HS | ND
  STUDENT_CLASSIFICATION_BOAP TEXT NOT NULL,     -- classification at beginning of period
  STUDENT_POPULATION         TEXT NOT NULL,      -- F first-time, T transfer, C continuing, R readmit, N non-degree, H high school (CCP)
  ADMISSIONS_POPULATION      TEXT NOT NULL,      -- same vocabulary, from admit record
  CURRENT_TIME_STATUS        TEXT NOT NULL CHECK (CURRENT_TIME_STATUS IN ('FT','PT')),
  PROGRAM                    TEXT NOT NULL REFERENCES PROGRAM(PROGRAM),
  DEGREE                     TEXT NOT NULL,
  COLLEGE                    TEXT NOT NULL,
  MAJOR                      TEXT NOT NULL,
  PROGRAM_CLASSIFICATION     TEXT NOT NULL,      -- CIP
  PRIM_ETHNICITY_CATEGORY    INTEGER,            -- IPEDS 1..9 (NULL = not yet derived)
  PRIM_ETHNICITY_CATEGORY_DESC TEXT,
  RESIDENCY                  TEXT NOT NULL CHECK (RESIDENCY IN ('I','O','N')), -- in-state / out-of-state / nonresident alien
  CAMPUS                     TEXT NOT NULL,
  TOTAL_CREDITS              REAL NOT NULL,
  TOTAL_CREDITS_ATTEMPTED    REAL NOT NULL,
  TOTAL_CREDITS_EARNED       REAL NOT NULL,      -- cumulative as of end of term
  TOTAL_GPA_CREDITS          REAL NOT NULL,      -- cumulative GPA hours
  TOTAL_QUALITY_POINTS       REAL NOT NULL,      -- cumulative quality points
  CUMULATIVE_GPA             REAL,
  CENSUS_FTE_1               REAL NOT NULL,
  ENROLL_CENSUS_DATE1_IND    TEXT NOT NULL CHECK (ENROLL_CENSUS_DATE1_IND IN ('Y','N')),
  DISTANCE_ED_ALL_IND        TEXT NOT NULL CHECK (DISTANCE_ED_ALL_IND IN ('Y','N')),
  DISTANCE_ED_SOME_IND       TEXT NOT NULL CHECK (DISTANCE_ED_SOME_IND IN ('Y','N')),
  CCP_IND                    TEXT NOT NULL CHECK (CCP_IND IN ('Y','N')), -- College Credit Plus (Ohio dual enrollment); institution-defined
  LIVING_ARRANGEMENT         TEXT NOT NULL CHECK (LIVING_ARRANGEMENT IN ('L','D','U')),
  HEI_ADMISSION_AREA         TEXT NOT NULL,      -- HGH UND GRD NDG PRO
  HEI_SUBSIDY_ELIGIBILITY    TEXT NOT NULL,      -- EL / IO / ...
  PRIMARY KEY (PERSON_UID, ACADEMIC_PERIOD, PROGRAM_NUMBER)
);

CREATE INDEX ix_govstu_period ON GOVERNMENT_STUDENT (ACADEMIC_PERIOD, STUDENT_LEVEL);
CREATE INDEX ix_govstu_program ON GOVERNMENT_STUDENT (PROGRAM);

CREATE TABLE COURSE_SECTION (
  ACADEMIC_PERIOD          TEXT NOT NULL REFERENCES ACADEMIC_PERIOD(ACADEMIC_PERIOD),
  COURSE_REFERENCE_NUMBER  TEXT NOT NULL,       -- CRN
  SUBJECT                  TEXT NOT NULL,
  COURSE_NUMBER            TEXT NOT NULL,
  COURSE_TITLE             TEXT NOT NULL,
  COURSE_LEVEL             TEXT NOT NULL CHECK (COURSE_LEVEL IN ('UG','GR')),
  CREDIT_HOURS             REAL NOT NULL,
  INSTRUCTION_METHOD       TEXT NOT NULL CHECK (INSTRUCTION_METHOD IN ('TR','OL','HY')), -- traditional / online / hybrid
  CAMPUS                   TEXT NOT NULL,
  MAX_ENROLLMENT           INTEGER NOT NULL,
  PRIMARY KEY (ACADEMIC_PERIOD, COURSE_REFERENCE_NUMBER)
);

CREATE TABLE STUDENT_COURSE (
  PERSON_UID               INTEGER NOT NULL REFERENCES PERSON_DETAIL(PERSON_UID),
  ACADEMIC_PERIOD          TEXT NOT NULL,
  COURSE_REFERENCE_NUMBER  TEXT NOT NULL,
  REGISTRATION_STATUS      TEXT NOT NULL,       -- RE registered, RW withdrawn, DD dropped
  COURSE_CREDITS           REAL NOT NULL,       -- the name the ODS STUDENT_COURSE view uses
  FINAL_GRADE              TEXT,
  QUALITY_POINTS           REAL,
  PRIMARY KEY (PERSON_UID, ACADEMIC_PERIOD, COURSE_REFERENCE_NUMBER),
  FOREIGN KEY (ACADEMIC_PERIOD, COURSE_REFERENCE_NUMBER)
    REFERENCES COURSE_SECTION(ACADEMIC_PERIOD, COURSE_REFERENCE_NUMBER)
);

CREATE INDEX ix_stucourse_period ON STUDENT_COURSE (ACADEMIC_PERIOD, PERSON_UID);

CREATE TABLE ACADEMIC_OUTCOME (
  PERSON_UID              INTEGER NOT NULL REFERENCES PERSON_DETAIL(PERSON_UID),
  OUTCOME_NUMBER          INTEGER NOT NULL,
  ACADEMIC_PERIOD         TEXT NOT NULL REFERENCES ACADEMIC_PERIOD(ACADEMIC_PERIOD),
  OUTCOME_GRADUATION_DATE TEXT NOT NULL,
  STATUS                  TEXT NOT NULL,        -- AW awarded
  PROGRAM                 TEXT NOT NULL REFERENCES PROGRAM(PROGRAM),
  DEGREE                  TEXT NOT NULL,
  PROGRAM_CLASSIFICATION  TEXT NOT NULL,
  AWARD_CATEGORY          TEXT NOT NULL,        -- IPEDS award level, e.g. 05 bachelor's, 07 master's
  PRIMARY KEY (PERSON_UID, OUTCOME_NUMBER)
);
