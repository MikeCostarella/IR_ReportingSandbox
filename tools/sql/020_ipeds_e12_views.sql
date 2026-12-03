-- 020_ipeds_e12_views.sql — IPEDS 12-Month Enrollment (E12) as SQL views.
--
-- The 12-month period is July 1 – June 30 (ACADEMIC_PERIOD.IN_E12_PERIOD = 1).
-- IPEDS wants an UNDUPLICATED headcount: a student who enrolled in several
-- terms is one row. v_e12_student collapses the term rows to one row per
-- person and applies the survey rules; the Part views aggregate it into the
-- cells the key-value upload file wants.
--
-- Rules applied (and where IPEDS leaves a choice, the choice made):
--   level        : the student's level in the LAST term enrolled in the period
--                  (a UG who became GR mid-year is reported once, as GR)
--   full/part    : attendance status in the FIRST term enrolled in the period
--   first-time   : STUDENT_POPULATION = 'F' in any term of the period
--   transfer-in  : STUDENT_POPULATION = 'T' in any term of the period
--   degree-seeking: the primary program's DEGREE_SEEKING_IND
--   distance ed  : exclusive = every counted registration in the period online;
--                  some = at least one online and at least one not
--   race/sex     : PRIM_ETHNICITY_CATEGORY (1..9) and GENDER (M=1, F=2;
--                  N = unknown, reported in Part D, excluded from Part A)

DROP VIEW IF EXISTS v_e12_student;
CREATE VIEW v_e12_student AS
WITH in_period AS (
  SELECT g.*, ap.START_DATE
  FROM GOVERNMENT_STUDENT g
  JOIN ACADEMIC_PERIOD ap ON ap.ACADEMIC_PERIOD = g.ACADEMIC_PERIOD
  WHERE ap.IN_E12_PERIOD = 1
    AND g.PRIMARY_PROGRAM_IND = 'Y'
    AND g.ENROLL_CENSUS_DATE1_IND = 'Y'
),
ordered AS (
  SELECT ip.*,
         ROW_NUMBER() OVER (PARTITION BY PERSON_UID ORDER BY START_DATE ASC)  AS rn_first,
         ROW_NUMBER() OVER (PARTITION BY PERSON_UID ORDER BY START_DATE DESC) AS rn_last
  FROM in_period ip
),
per_person AS (
  SELECT PERSON_UID,
         MAX(CASE WHEN rn_last  = 1 THEN STUDENT_LEVEL END)        AS STUDENT_LEVEL,
         MAX(CASE WHEN rn_last  = 1 THEN PROGRAM END)              AS PROGRAM,
         MAX(CASE WHEN rn_first = 1 THEN CURRENT_TIME_STATUS END)  AS TIME_STATUS,
         MAX(CASE WHEN STUDENT_POPULATION = 'F' THEN 1 ELSE 0 END) AS IS_FIRST_TIME,
         MAX(CASE WHEN STUDENT_POPULATION = 'T' THEN 1 ELSE 0 END) AS IS_TRANSFER,
         MAX(CASE WHEN STUDENT_CLASSIFICATION = 'HS' THEN 1 ELSE 0 END) AS IS_HIGH_SCHOOL,
         MAX(CASE WHEN CCP_IND = 'Y' THEN 1 ELSE 0 END)            AS IS_DUAL,  -- within College Credit Plus
         MAX(CASE WHEN rn_last  = 1 THEN PRIM_ETHNICITY_CATEGORY END) AS RACE_ETHNICITY,
         COUNT(*)                                                  AS TERMS_ENROLLED
  FROM ordered
  GROUP BY PERSON_UID
),
de AS (
  -- distance education across the whole period, from counted registrations
  SELECT sc.PERSON_UID,
         SUM(CASE WHEN cs.INSTRUCTION_METHOD = 'OL' THEN 1 ELSE 0 END) AS n_online,
         COUNT(*)                                                      AS n_total
  FROM STUDENT_COURSE sc
  JOIN COURSE_SECTION cs
    ON cs.ACADEMIC_PERIOD = sc.ACADEMIC_PERIOD
   AND cs.COURSE_REFERENCE_NUMBER = sc.COURSE_REFERENCE_NUMBER
  JOIN ACADEMIC_PERIOD ap ON ap.ACADEMIC_PERIOD = sc.ACADEMIC_PERIOD
  WHERE ap.IN_E12_PERIOD = 1 AND sc.REGISTRATION_STATUS = 'RE'
  GROUP BY sc.PERSON_UID
)
SELECT pp.PERSON_UID,
       pd.ID                                                      AS STUDENT_ID,
       (SELECT UNITID FROM INSTITUTION LIMIT 1)                   AS UNITID,
       CASE WHEN pp.STUDENT_LEVEL = 'GR' THEN 'Graduate' ELSE 'Undergraduate' END AS STUDENT_LEVEL,
       CASE WHEN pp.TIME_STATUS = 'FT' THEN 1 ELSE 0 END           AS IS_FULL_TIME,
       pp.IS_FIRST_TIME,
       pp.IS_TRANSFER,
       CASE WHEN pr.DEGREE_SEEKING_IND = 'Y' THEN 1 ELSE 0 END     AS IS_DEGREE_CERT_SEEKING,
       pp.IS_HIGH_SCHOOL,
       pp.IS_DUAL,
       pp.RACE_ETHNICITY,
       CASE pd.GENDER WHEN 'M' THEN 1 WHEN 'F' THEN 2 ELSE NULL END AS SEX,
       CASE pd.GENDER WHEN 'M' THEN 1 WHEN 'F' THEN 2 ELSE 3 END    AS GENDER_DETAIL,
       CASE WHEN de.n_total > 0 AND de.n_online = de.n_total THEN 1 ELSE 0 END AS DISTANCE_ED_ALL,
       CASE WHEN de.n_online > 0 AND de.n_online < de.n_total THEN 1 ELSE 0 END AS DISTANCE_ED_SOME,
       pr.DEGREE,
       pr.COLLEGE,
       pr.PROGRAM_CLASSIFICATION,
       pp.TERMS_ENROLLED
FROM per_person pp
JOIN PERSON_DETAIL pd ON pd.PERSON_UID = pp.PERSON_UID
JOIN PROGRAM pr       ON pr.PROGRAM = pp.PROGRAM
LEFT JOIN de          ON de.PERSON_UID = pp.PERSON_UID;

-- Part A — unduplicated headcount by line / race / sex.
-- Line numbers are IPEDS's for 4-year degree-granting institutions:
--   1  FT first-time degree/cert-seeking UG      15 PT first-time degree/cert-seeking UG
--   2  FT transfer-in degree/cert-seeking UG     16 PT transfer-in degree/cert-seeking UG
--   3  FT continuing degree/cert-seeking UG      17 PT continuing degree/cert-seeking UG
--   7  FT non-degree/cert-seeking UG             21 PT non-degree/cert-seeking UG
--   11 FT graduate                               25 PT graduate
DROP VIEW IF EXISTS v_e12_partA;
CREATE VIEW v_e12_partA AS
WITH lined AS (
  SELECT s.*,
         CASE
           WHEN STUDENT_LEVEL = 'Graduate' AND IS_FULL_TIME = 1 THEN 11
           WHEN STUDENT_LEVEL = 'Graduate'                       THEN 25
           WHEN IS_DEGREE_CERT_SEEKING = 0 AND IS_FULL_TIME = 1  THEN 7
           WHEN IS_DEGREE_CERT_SEEKING = 0                       THEN 21
           WHEN IS_FIRST_TIME = 1 AND IS_FULL_TIME = 1           THEN 1
           WHEN IS_FIRST_TIME = 1                                THEN 15
           WHEN IS_TRANSFER = 1 AND IS_FULL_TIME = 1             THEN 2
           WHEN IS_TRANSFER = 1                                  THEN 16
           WHEN IS_FULL_TIME = 1                                 THEN 3
           ELSE 17
         END AS LINE
  FROM v_e12_student s
  WHERE SEX IS NOT NULL            -- unknown sex is reported in Part D
    AND RACE_ETHNICITY IS NOT NULL -- missing category is a validation error
)
SELECT UNITID, 'E1D' AS SURVSECT, 'A' AS PART,
       LINE, RACE_ETHNICITY AS RACE, SEX, COUNT(*) AS COUNT
FROM lined
GROUP BY UNITID, LINE, RACE_ETHNICITY, SEX
ORDER BY LINE, RACE, SEX;

-- Part B — instructional activity for the 12-month period.
--   CREDHRSU  undergraduate credit hours      CONTHRS  UG clock/contact hours (0: credit-hour institution)
--   CREDHRSG  graduate credit hours, excluding doctoral
--   RDOCFTE   FTE of doctoral students (institution method: doctoral credit hours / 18)
DROP VIEW IF EXISTS v_e12_partB;
CREATE VIEW v_e12_partB AS
WITH reg AS (
  SELECT sc.COURSE_CREDITS, cs.COURSE_LEVEL, pr.DEGREE
  FROM STUDENT_COURSE sc
  JOIN COURSE_SECTION cs
    ON cs.ACADEMIC_PERIOD = sc.ACADEMIC_PERIOD
   AND cs.COURSE_REFERENCE_NUMBER = sc.COURSE_REFERENCE_NUMBER
  JOIN ACADEMIC_PERIOD ap ON ap.ACADEMIC_PERIOD = sc.ACADEMIC_PERIOD
  JOIN GOVERNMENT_STUDENT g
    ON g.PERSON_UID = sc.PERSON_UID AND g.ACADEMIC_PERIOD = sc.ACADEMIC_PERIOD
   AND g.PRIMARY_PROGRAM_IND = 'Y'
  JOIN PROGRAM pr ON pr.PROGRAM = g.PROGRAM
  WHERE ap.IN_E12_PERIOD = 1 AND sc.REGISTRATION_STATUS = 'RE'
)
SELECT (SELECT UNITID FROM INSTITUTION LIMIT 1) AS UNITID, 'E1D' AS SURVSECT, 'B' AS PART,
       CAST(ROUND(SUM(CASE WHEN COURSE_LEVEL = 'UG' THEN COURSE_CREDITS ELSE 0 END)) AS INTEGER) AS CREDHRSU,
       0 AS CONTHRS,
       CAST(ROUND(SUM(CASE WHEN COURSE_LEVEL = 'GR' AND DEGREE <> 'PHD' THEN COURSE_CREDITS ELSE 0 END)) AS INTEGER) AS CREDHRSG,
       ROUND(SUM(CASE WHEN COURSE_LEVEL = 'GR' AND DEGREE = 'PHD' THEN COURSE_CREDITS ELSE 0 END) / 18.0, 2) AS RDOCFTE
FROM reg;

-- Part C — distance education by level/degree-seeking group.
--   LINE 1 degree/cert-seeking UG, 2 non-degree UG, 3 graduate
DROP VIEW IF EXISTS v_e12_partC;
CREATE VIEW v_e12_partC AS
WITH lined AS (
  SELECT s.*,
         CASE WHEN STUDENT_LEVEL = 'Graduate' THEN 3
              WHEN IS_DEGREE_CERT_SEEKING = 1 THEN 1
              ELSE 2 END AS LINE
  FROM v_e12_student s
)
SELECT UNITID, 'E1D' AS SURVSECT, 'C' AS PART, LINE,
       SUM(DISTANCE_ED_ALL)  AS ENROLL_EXCLUSIVE,
       SUM(DISTANCE_ED_SOME) AS ENROLL_SOME
FROM lined
GROUP BY UNITID, LINE
ORDER BY LINE;

-- Part D — students whose sex is unknown, by level.
DROP VIEW IF EXISTS v_e12_partD;
CREATE VIEW v_e12_partD AS
SELECT UNITID, 'E1D' AS SURVSECT, 'D' AS PART,
       SUM(CASE WHEN STUDENT_LEVEL = 'Undergraduate' AND SEX IS NULL THEN 1 ELSE 0 END) AS FYSEXUG,
       SUM(CASE WHEN STUDENT_LEVEL = 'Graduate'      AND SEX IS NULL THEN 1 ELSE 0 END) AS FYSEXG
FROM v_e12_student
GROUP BY UNITID;

-- Part E — high-school students enrolled for credit, by race / sex.
DROP VIEW IF EXISTS v_e12_partE;
CREATE VIEW v_e12_partE AS
SELECT UNITID, 'E1D' AS SURVSECT, 'E' AS PART,
       RACE_ETHNICITY AS RACE, SEX, COUNT(*) AS COUNT
FROM v_e12_student
WHERE IS_HIGH_SCHOOL = 1 AND SEX IS NOT NULL AND RACE_ETHNICITY IS NOT NULL
GROUP BY UNITID, RACE_ETHNICITY, SEX
ORDER BY RACE, SEX;
