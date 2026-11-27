-- 010_derive.sql — ETL derivations run after the raw load.
--
-- In a real ODS some of these columns arrive pre-derived (Banner populates
-- PRIM_ETHNICITY_CATEGORY from GORPRAC/GORRACE). The sandbox derives them in
-- SQL so the rule is visible and testable. Rerunnable.

-- 1. IPEDS race/ethnicity category (the federal "primary ethnicity" rollup):
--      1 Nonresident alien            5 Black or African American
--      2 Hispanic/Latino               6 Native Hawaiian / Other Pacific Islander
--      3 American Indian/Alaska Native 7 White
--      4 Asian                         8 Two or more races
--                                      9 Race and ethnicity unknown
--    Precedence: nonresident first, then Hispanic, then race count.
UPDATE GOVERNMENT_STUDENT
SET PRIM_ETHNICITY_CATEGORY = (
  SELECT CASE
           WHEN p.CITIZENSHIP_TYPE = 'NR'                 THEN 1
           WHEN p.HISPANIC_LATINO_ETHNICITY_IND = 'Y'     THEN 2
           WHEN p.RACE_COUNT = 0                          THEN 9
           WHEN p.RACE_COUNT > 1                          THEN 8
           WHEN p.RACE_AMERICAN_INDIAN_IND = 'Y'          THEN 3
           WHEN p.RACE_ASIAN_IND = 'Y'                    THEN 4
           WHEN p.RACE_BLACK_IND = 'Y'                    THEN 5
           WHEN p.RACE_PACIFIC_ISLANDER_IND = 'Y'         THEN 6
           WHEN p.RACE_WHITE_IND = 'Y'                    THEN 7
           ELSE 9
         END
  FROM PERSON_DETAIL p
  WHERE p.PERSON_UID = GOVERNMENT_STUDENT.PERSON_UID
)
WHERE PRIM_ETHNICITY_CATEGORY IS NULL;

UPDATE GOVERNMENT_STUDENT
SET PRIM_ETHNICITY_CATEGORY_DESC = CASE PRIM_ETHNICITY_CATEGORY
  WHEN 1 THEN 'Nonresident alien'
  WHEN 2 THEN 'Hispanic/Latino'
  WHEN 3 THEN 'American Indian or Alaska Native'
  WHEN 4 THEN 'Asian'
  WHEN 5 THEN 'Black or African American'
  WHEN 6 THEN 'Native Hawaiian or Other Pacific Islander'
  WHEN 7 THEN 'White'
  WHEN 8 THEN 'Two or more races'
  WHEN 9 THEN 'Race and ethnicity unknown'
END;

-- 2. Cumulative GPA from the stored GPA hours and quality points
--    (HEI edit: quality points / GPA hours must equal the reported GPA).
UPDATE GOVERNMENT_STUDENT
SET CUMULATIVE_GPA = CASE
  WHEN TOTAL_GPA_CREDITS > 0 THEN ROUND(TOTAL_QUALITY_POINTS / TOTAL_GPA_CREDITS, 3)
  ELSE NULL END
WHERE CUMULATIVE_GPA IS NULL;

-- 3. Distance-education flags per student per term, from the registrations
--    that count (RE = registered) and the section's instruction method.
UPDATE GOVERNMENT_STUDENT
SET DISTANCE_ED_ALL_IND = CASE WHEN x.n_total > 0 AND x.n_online = x.n_total THEN 'Y' ELSE 'N' END,
    DISTANCE_ED_SOME_IND = CASE WHEN x.n_online > 0 AND x.n_online < x.n_total THEN 'Y' ELSE 'N' END
FROM (
  SELECT sc.PERSON_UID, sc.ACADEMIC_PERIOD,
         COUNT(*)                                                   AS n_total,
         SUM(CASE WHEN cs.INSTRUCTION_METHOD = 'OL' THEN 1 ELSE 0 END) AS n_online
  FROM STUDENT_COURSE sc
  JOIN COURSE_SECTION cs
    ON cs.ACADEMIC_PERIOD = sc.ACADEMIC_PERIOD
   AND cs.COURSE_REFERENCE_NUMBER = sc.COURSE_REFERENCE_NUMBER
  WHERE sc.REGISTRATION_STATUS = 'RE'
  GROUP BY sc.PERSON_UID, sc.ACADEMIC_PERIOD
) AS x
WHERE x.PERSON_UID = GOVERNMENT_STUDENT.PERSON_UID
  AND x.ACADEMIC_PERIOD = GOVERNMENT_STUDENT.ACADEMIC_PERIOD;
