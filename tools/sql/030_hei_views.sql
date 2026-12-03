-- 030_hei_views.sql — Ohio HEI enrollment-area files as SQL views.
--
-- HEI (ODHE's Higher Education Information system) takes fixed-width text
-- files, one record per line, preceded by a header record. The enrollment
-- area's two student files are:
--   SE  Student Entrance   — one record per student per admission area,
--                            demographics; loaded before any SN/CN record
--   SN  Student Enrollment — one record per student per campus per term,
--                            rank, residency, subsidy, cumulative GPA, program
-- v_hei_sn and v_hei_se produce the field VALUES; the exporter pads them to
-- the documented column positions. Every term is in the view; the exporter
-- picks one (HEI_YEAR, HEI_TERM).

-- Student Enrollment (SN) — ODHE record layout (59 characters):
--   cols  1- 4  Campus                           A4
--   cols  5-13  Student Identifier               AN9, left-justified
--   cols 14-15  Student Rank                     A2   (Rank Codes)
--   col  16     Residency Status                 A1   (Residency Status Codes)
--   col  17     Special Status                   A1   (Special Status Codes)
--   cols 18-19  Student Subsidy Eligibility      A2   (EL, IO, ...)
--   cols 20-24  Cumulative GPA Credit Hours      N5   hundredths
--   cols 25-30  Cumulative GPA Quality Points    N6   hundredths
--   cols 31-35  Cumulative Credit Hours Earned   N5   hundredths
--   cols 36-50  Academic Program Code            AN15 (UNDECI if undecided)
--   cols 51-56  Major Field of Study             AN6  (Subject Codes; UNDECI)
--   col  57     Living Arrangements              A1   L on campus / D not / U unknown
--   col  58     Incarcerated Student Status      A1   Y/N
--   col  59     Delete Switch                    A1   Y/N
DROP VIEW IF EXISTS v_hei_sn;
CREATE VIEW v_hei_sn AS
SELECT ap.HEI_YEAR,
       ap.HEI_TERM,
       g.ACADEMIC_PERIOD,
       (SELECT HEI_CAMPUS FROM INSTITUTION LIMIT 1)               AS CAMPUS,
       pd.ID                                                      AS STUDENT_IDENTIFIER,
       CASE g.STUDENT_CLASSIFICATION                              -- HEI Rank Codes
         WHEN 'FR' THEN 'FR' WHEN 'SO' THEN 'SO' WHEN 'JR' THEN 'JR' WHEN 'SR' THEN 'SR'
         WHEN 'MA' THEN 'MA' WHEN 'DR' THEN 'DR'
         WHEN 'HS' THEN 'HS' WHEN 'ND' THEN 'ND'
         ELSE '??' END                                            AS STUDENT_RANK,
       CASE g.RESIDENCY WHEN 'I' THEN 'R' WHEN 'O' THEN 'N' ELSE 'N' END AS RESIDENCY_STATUS,
       CASE WHEN g.CCP_IND = 'Y' THEN 'C'                         -- College Credit Plus
            ELSE 'N' END                                          AS SPECIAL_STATUS,
       g.HEI_SUBSIDY_ELIGIBILITY                                  AS SUBSIDY_ELIGIBILITY,
       CAST(ROUND(g.TOTAL_GPA_CREDITS    * 100) AS INTEGER)       AS CUM_GPA_CREDIT_HOURS_H,
       CAST(ROUND(g.TOTAL_QUALITY_POINTS * 100) AS INTEGER)       AS CUM_GPA_QUALITY_POINTS_H,
       CAST(ROUND(g.TOTAL_CREDITS_EARNED * 100) AS INTEGER)       AS CUM_CREDIT_HOURS_EARNED_H,
       CASE WHEN pr.DEGREE_SEEKING_IND = 'Y' AND pr.PROGRAM <> 'UND-UND'
            THEN pr.HEI_PROGRAM_CODE ELSE 'UNDECI' END            AS ACADEMIC_PROGRAM_CODE,
       CASE WHEN pr.PROGRAM = 'UND-UND' THEN 'UNDECI'
            ELSE pr.HEI_SUBJECT_CODE END                          AS MAJOR_FIELD_OF_STUDY,
       g.LIVING_ARRANGEMENT                                       AS LIVING_ARRANGEMENTS,
       'N'                                                        AS INCARCERATED_STATUS,
       'N'                                                        AS DELETE_SWITCH,
       g.PERSON_UID
FROM GOVERNMENT_STUDENT g
JOIN ACADEMIC_PERIOD ap ON ap.ACADEMIC_PERIOD = g.ACADEMIC_PERIOD
JOIN PERSON_DETAIL pd   ON pd.PERSON_UID = g.PERSON_UID
JOIN PROGRAM pr         ON pr.PROGRAM = g.PROGRAM
WHERE g.PRIMARY_PROGRAM_IND = 'Y'
  AND g.ENROLL_CENSUS_DATE1_IND = 'Y';

-- Student Entrance (SE) — one record per student per admission area.
-- Verified positions (ODHE SE layout, new HEI, effective AU 2017):
--   cols  1- 9  Student Identifier                  N9, left-justified
--   col  10     Institution Assigned Identifier Sw  Y/N (Y = not an SSN)
--   cols 11-13  Admission Area                      A3  HGH UND GRD NDG PRO
--   col  14     Sex                                 M/F/N
--   cols 15-22  Date of Birth                       MMDDYYYY (UKUKUNKN unknown)
--   col  23     Hispanic/Latino Ethnicity           Y/N
--   col  24     American Indian or Alaska Native    Y/N
--   col  25     Asian                               Y/N
--   col  26     Black or African American           Y/N
--   col  27     Native Hawaiian / Pacific Islander  Y/N
--   col  28     White                               Y/N
--   cols 31-32  Country of residence                AN2
--   cols 33-34  State of residence                  A2
-- The remaining SE columns could not be verified against the live ODHE page,
-- so the exporter writes SE as the CSV form HEI also accepts (column names in
-- the first row) rather than guess fixed positions.
DROP VIEW IF EXISTS v_hei_se;
CREATE VIEW v_hei_se AS
SELECT DISTINCT
       ap.HEI_YEAR, ap.HEI_TERM, g.ACADEMIC_PERIOD,
       pd.ID                                                      AS STUDENT_IDENTIFIER,
       'Y'                                                        AS INSTITUTION_ASSIGNED_ID_SWITCH,
       g.HEI_ADMISSION_AREA                                       AS ADMISSION_AREA,
       pd.GENDER                                                  AS SEX,
       substr(pd.BIRTH_DATE, 6, 2) || substr(pd.BIRTH_DATE, 9, 2) || substr(pd.BIRTH_DATE, 1, 4) AS DATE_OF_BIRTH,
       CASE pd.HISPANIC_LATINO_ETHNICITY_IND WHEN 'Y' THEN 'Y' ELSE 'N' END AS HISPANIC_LATINO,
       pd.RACE_AMERICAN_INDIAN_IND                                AS RACE_AMERICAN_INDIAN,
       pd.RACE_ASIAN_IND                                          AS RACE_ASIAN,
       pd.RACE_BLACK_IND                                          AS RACE_BLACK,
       pd.RACE_PACIFIC_ISLANDER_IND                               AS RACE_PACIFIC_ISLANDER,
       pd.RACE_WHITE_IND                                          AS RACE_WHITE,
       CASE WHEN pd.CITIZENSHIP_TYPE = 'NR' THEN 'Y' ELSE 'N' END AS NONRESIDENT_ALIEN,
       CASE WHEN pd.STATE_PROVINCE = '' THEN pd.NATION_OF_CITIZENSHIP ELSE 'US' END AS COUNTRY_OF_RESIDENCE,
       pd.STATE_PROVINCE                                          AS STATE_OF_RESIDENCE,
       pd.COUNTY                                                  AS COUNTY_OF_RESIDENCE,
       pd.POSTAL_CODE                                             AS ZIP_CODE,
       COALESCE(CAST(pd.HS_GRAD_YEAR AS TEXT), '')                AS HS_GRADUATION_YEAR,
       pd.FIRST_GENERATION_IND                                    AS FIRST_GENERATION,
       'N'                                                        AS DELETE_SWITCH,
       g.PERSON_UID
FROM GOVERNMENT_STUDENT g
JOIN ACADEMIC_PERIOD ap ON ap.ACADEMIC_PERIOD = g.ACADEMIC_PERIOD
JOIN PERSON_DETAIL pd   ON pd.PERSON_UID = g.PERSON_UID
WHERE g.PRIMARY_PROGRAM_IND = 'Y'
  AND g.ENROLL_CENSUS_DATE1_IND = 'Y';
