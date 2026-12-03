"""Export the sandbox ODS as a Power BI star schema (CSV files).

Reads react-app/public/data/ods.sqlite.gz (the same database the live site
uses), writes powerbi/data/*.csv and powerbi/expected-values.md -- the numbers
the DAX measures should reproduce, so the report can be reconciled to source.

    cd C:\\projects\\IR_ReportingSandbox
    python tools\\05_export_powerbi.py

Every row is synthetic. Student names, IDs and birth dates are NOT exported:
the model is keyed on PERSON_UID only, the way an IR office would share a
de-identified extract.
"""
from __future__ import annotations

import csv
import gzip
import shutil
import sqlite3
import tempfile
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "react-app" / "public" / "data" / "ods.sqlite.gz"
OUT = ROOT / "powerbi" / "data"

RACE = {
    0: ("Invalid (0) - data defect", 99),
    1: ("U.S. Nonresident", 1),  # IPEDS label; the ODS still says "Nonresident alien"
    2: ("Hispanic/Latino", 2),
    3: ("American Indian or Alaska Native", 3),
    4: ("Asian", 4),
    5: ("Black or African American", 5),
    6: ("Native Hawaiian or Other Pacific Islander", 6),
    7: ("White", 7),
    8: ("Two or more races", 8),
    9: ("Race and ethnicity unknown", 9),
}
POPULATION = {"F": "First-time", "T": "Transfer", "C": "Continuing", "R": "Readmit",
              "N": "Non-degree", "H": "High school (CCP)"}
CLASSIF = {"FR": ("Freshman", 1), "SO": ("Sophomore", 2), "JR": ("Junior", 3), "SR": ("Senior", 4),
           "MA": ("Master's", 5), "DR": ("Doctoral", 6), "HS": ("High school", 7),
           "ND": ("Non-degree", 8), "XX": ("Unmapped (XX) - data defect", 99)}
RESIDENCY = {"I": "In-state", "O": "Out-of-state", "N": "Nonresident"}
LIVING = {"L": "On campus", "D": "Off campus", "U": "Unknown"}
GENDER = {"M": "Male", "F": "Female", "N": "Another / not reported"}
AWARD = {"03": "Associate's", "05": "Bachelor's", "07": "Master's", "17": "Doctor's - research/scholarship"}
TERM_TYPE = {"AU": "Fall", "SP": "Spring", "SM": "Summer"}
INSTR = {"TR": "Face-to-face", "OL": "Online", "HY": "Hybrid"}


def open_db() -> sqlite3.Connection:
    tmp = Path(tempfile.mkdtemp()) / "ods.sqlite"
    with gzip.open(SRC, "rb") as f, open(tmp, "wb") as g:
        shutil.copyfileobj(f, g)
    conn = sqlite3.connect(tmp)
    conn.row_factory = sqlite3.Row
    return conn


def write(name: str, header: list[str], rows: list[list]) -> int:
    OUT.mkdir(parents=True, exist_ok=True)
    with open(OUT / f"{name}.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f)
        w.writerow(header)
        w.writerows(rows)
    return len(rows)


def age_band(age: int) -> tuple[str, int]:
    if age < 18:
        return "Under 18", 1
    if age <= 24:
        return "18-24", 2
    if age <= 34:
        return "25-34", 3
    return "35 and over", 4


def main() -> None:
    c = open_db()
    counts: dict[str, int] = {}

    # ---- DimTerm ---------------------------------------------------------
    terms = c.execute("""SELECT ap.*, cs.CENSUS_DATE FROM ACADEMIC_PERIOD ap
                         JOIN CENSUS_SNAPSHOT cs USING (ACADEMIC_PERIOD) ORDER BY ACADEMIC_PERIOD""").fetchall()
    periods = {t["ACADEMIC_PERIOD"] for t in terms}
    census = {t["ACADEMIC_PERIOD"]: t["CENSUS_DATE"] for t in terms}
    rows = []
    for i, t in enumerate(terms, 1):
        p = t["ACADEMIC_PERIOD"]
        py = str(int(p) - 100)
        nxt = str(int(p) + 100) if t["HEI_TERM"] == "AU" else ""
        rows.append([p, t["ACADEMIC_PERIOD_DESC"], TERM_TYPE[t["HEI_TERM"]], t["ACADEMIC_YEAR"],
                     "20" + t["ACADEMIC_YEAR"][:2] + "-" + t["ACADEMIC_YEAR"][2:], i,
                     t["START_DATE"], t["END_DATE"], t["CENSUS_DATE"], t["IN_E12_PERIOD"],
                     py if py in periods else "", nxt if nxt in periods else ""])
    counts["DimTerm"] = write("DimTerm", ["AcademicPeriod", "Term", "TermType", "AcademicYearCode", "AcademicYear",
                                          "TermSort", "StartDate", "EndDate", "CensusDate", "InE12Window",
                                          "PriorYearPeriod", "NextFallPeriod"], rows)

    # ---- DimProgram ------------------------------------------------------
    rows = [[r["PROGRAM"], r["PROGRAM_DESC"], "Undergraduate" if r["STUDENT_LEVEL"] == "UG" else "Graduate",
             r["DEGREE"], r["COLLEGE"], r["COLLEGE_DESC"], r["DEPARTMENT"], r["MAJOR_DESC"],
             r["PROGRAM_CLASSIFICATION"], r["PROGRAM_CLASSIFICATION"][:2],
             "Yes" if r["DEGREE_SEEKING_IND"] == "Y" else "No"]
            for r in c.execute("SELECT * FROM PROGRAM ORDER BY COLLEGE, PROGRAM")]
    counts["DimProgram"] = write("DimProgram", ["Program", "ProgramName", "ProgramLevel", "Degree", "College",
                                                "CollegeName", "Department", "Major", "CIP", "CIPFamily",
                                                "DegreeSeeking"], rows)

    # ---- DimRaceEthnicity ------------------------------------------------
    counts["DimRaceEthnicity"] = write("DimRaceEthnicity", ["RaceKey", "RaceEthnicity", "RaceSort"],
                                       [[k, v[0], v[1]] for k, v in RACE.items()])

    # ---- DimStudent (de-identified) --------------------------------------
    people = {r["PERSON_UID"]: r for r in c.execute("SELECT * FROM PERSON_DETAIL")}
    rows = []
    for uid, r in sorted(people.items()):
        state = r["STATE_PROVINCE"]
        rows.append([uid, GENDER[r["GENDER"]],
                     {"C": "U.S. citizen", "P": "Permanent resident", "NR": "Nonresident"}[r["CITIZENSHIP_TYPE"]],
                     state or "(International)", r["COUNTY"] if state == "OH" and r["COUNTY"] else "(Outside Ohio)",
                     {"Y": "Yes", "N": "No", "U": "Unknown"}[r["FIRST_GENERATION_IND"]],
                     r["HS_GRAD_YEAR"] if r["HS_GRAD_YEAR"] is not None else ""])
    counts["DimStudent"] = write("DimStudent", ["StudentKey", "Gender", "Citizenship", "HomeState", "HomeCounty",
                                                "FirstGeneration", "HSGradYear"], rows)

    # ---- FactEnrollment (census, primary program, one row per student-term)
    rows = []
    for g in c.execute("""SELECT g.*, pr.DEGREE_SEEKING_IND FROM GOVERNMENT_STUDENT g
                          JOIN PROGRAM pr ON pr.PROGRAM = g.PROGRAM
                          WHERE g.PRIMARY_PROGRAM_IND='Y' AND g.ENROLL_CENSUS_DATE1_IND='Y'
                          ORDER BY g.ACADEMIC_PERIOD, g.PERSON_UID"""):
        uid, p = g["PERSON_UID"], g["ACADEMIC_PERIOD"]
        b = date.fromisoformat(people[uid]["BIRTH_DATE"])
        cd = date.fromisoformat(census[p])
        age = cd.year - b.year - ((cd.month, cd.day) < (b.month, b.day))
        band, band_sort = age_band(age)
        # Distance-ed flags as the ODS carries them (these feed IPEDS); fall back to registrations
        if g["DISTANCE_ED_ALL_IND"] == "Y":
            dist = "Exclusively online"
        elif g["DISTANCE_ED_SOME_IND"] == "Y":
            dist = "Some online"
        else:
            dist = "No online"
        cls, cls_sort = CLASSIF.get(g["STUDENT_CLASSIFICATION"], (g["STUDENT_CLASSIFICATION"], 98))
        ftft = int(g["STUDENT_LEVEL"] == "UG" and g["STUDENT_POPULATION"] == "F"
                   and g["CURRENT_TIME_STATUS"] == "FT" and g["DEGREE_SEEKING_IND"] == "Y")
        rows.append([uid, p, g["PROGRAM"], g["PRIM_ETHNICITY_CATEGORY"] if g["PRIM_ETHNICITY_CATEGORY"] is not None else "",
                     "Undergraduate" if g["STUDENT_LEVEL"] == "UG" else "Graduate",
                     "Full-time" if g["CURRENT_TIME_STATUS"] == "FT" else "Part-time",
                     POPULATION.get(g["STUDENT_POPULATION"], g["STUDENT_POPULATION"]),
                     cls, cls_sort, RESIDENCY[g["RESIDENCY"]], LIVING[g["LIVING_ARRANGEMENT"]], dist,
                     "Yes" if g["STUDENT_CLASSIFICATION"] == "HS" else "No",
                     "Yes" if g["CCP_IND"] == "Y" else "No",  # DualEnrolled: College Credit Plus
                     age, band, band_sort, g["TOTAL_CREDITS"], g["CENSUS_FTE_1"],
                     g["TOTAL_CREDITS_EARNED"], g["TOTAL_GPA_CREDITS"], g["TOTAL_QUALITY_POINTS"],
                     g["CUMULATIVE_GPA"] if g["CUMULATIVE_GPA"] is not None else "", ftft])
    counts["FactEnrollment"] = write("FactEnrollment", [
        "StudentKey", "AcademicPeriod", "Program", "RaceKey", "StudentLevel", "TimeStatus", "EntryPopulation",
        "Classification", "ClassificationSort", "Residency", "LivingArrangement", "DistanceEd", "HighSchool",
        "DualEnrolled", "AgeAtCensus", "AgeBand", "AgeBandSort", "TermCredits", "CensusFTE", "CumCreditsEarned",
        "CumGPACredits", "CumQualityPoints", "CumulativeGPA", "IsFTFTCohort"], rows)

    # ---- DimCourseSection + FactRegistration -----------------------------
    rows = [[f'{r["ACADEMIC_PERIOD"]}-{r["COURSE_REFERENCE_NUMBER"]}', r["ACADEMIC_PERIOD"],
             r["COURSE_REFERENCE_NUMBER"], r["SUBJECT"], r["SUBJECT"] + " " + r["COURSE_NUMBER"],
             "Undergraduate" if r["COURSE_LEVEL"] == "UG" else "Graduate", r["CREDIT_HOURS"],
             INSTR[r["INSTRUCTION_METHOD"]], r["CAMPUS"], r["MAX_ENROLLMENT"]]
            for r in c.execute("SELECT * FROM COURSE_SECTION ORDER BY ACADEMIC_PERIOD, COURSE_REFERENCE_NUMBER")]
    counts["DimCourseSection"] = write("DimCourseSection", ["SectionKey", "AcademicPeriod", "CRN", "Subject",
                                                            "Course", "CourseLevel", "CreditHours",
                                                            "InstructionMethod", "Campus", "MaxEnrollment"], rows)
    rows = []
    for r in c.execute("SELECT * FROM STUDENT_COURSE ORDER BY ACADEMIC_PERIOD, PERSON_UID, COURSE_REFERENCE_NUMBER"):
        grade = r["FINAL_GRADE"] or ""
        withdrawn = r["REGISTRATION_STATUS"] == "RW"
        graded = int(not withdrawn and grade in ("A", "B", "C", "D", "F"))
        rows.append([r["PERSON_UID"], r["ACADEMIC_PERIOD"], f'{r["ACADEMIC_PERIOD"]}-{r["COURSE_REFERENCE_NUMBER"]}',
                     "Withdrawn" if withdrawn else "Registered", r["COURSE_CREDITS"], grade,
                     r["QUALITY_POINTS"] if r["QUALITY_POINTS"] is not None else "",
                     graded, int(graded or withdrawn), int(grade in ("D", "F") or withdrawn)])
    counts["FactRegistration"] = write("FactRegistration", ["StudentKey", "AcademicPeriod", "SectionKey",
                                                            "RegistrationStatus", "CreditHours", "FinalGrade",
                                                            "QualityPoints", "IsGraded", "IsDFWBase", "IsDFW"], rows)

    # ---- FactAward -------------------------------------------------------
    rows = [[r["PERSON_UID"], r["ACADEMIC_PERIOD"], r["PROGRAM"], r["DEGREE"], r["AWARD_CATEGORY"],
             AWARD.get(r["AWARD_CATEGORY"], r["AWARD_CATEGORY"]), r["OUTCOME_GRADUATION_DATE"]]
            for r in c.execute("SELECT * FROM ACADEMIC_OUTCOME WHERE STATUS='AW' ORDER BY ACADEMIC_PERIOD, PERSON_UID")]
    counts["FactAward"] = write("FactAward", ["StudentKey", "AcademicPeriod", "Program", "Degree", "AwardCategory",
                                              "AwardLevel", "GraduationDate"], rows)

    # ---- DataDefect (for the data-quality page) --------------------------
    rows = [[r["DEFECT_ID"], r["PERSON_UID"], r["ACADEMIC_PERIOD"], r["KIND"], r["DESCRIPTION"], r["EXPECTED_CATCH"]]
            for r in c.execute("SELECT * FROM DATA_DEFECT ORDER BY DEFECT_ID")]
    counts["DataDefect"] = write("DataDefect", ["DefectID", "StudentKey", "AcademicPeriod", "Kind", "Description",
                                                "EditThatShouldCatchIt"], rows)

    write_expected(c, counts)
    for k, v in counts.items():
        print(f"{k:18} {v:>7,} rows")


def write_expected(c: sqlite3.Connection, counts: dict[str, int]) -> None:
    q = lambda s: c.execute(s).fetchall()
    base = "FROM GOVERNMENT_STUDENT WHERE PRIMARY_PROGRAM_IND='Y' AND ENROLL_CENSUS_DATE1_IND='Y'"
    lines = ["# Expected values (reconcile the Power BI report to these)", "",
             "Computed straight from the ODS with SQL by `tools/05_export_powerbi.py`.",
             "If a card or table in Power BI disagrees, the model or the DAX is wrong.", "",
             "## Census headcount, FTE, full-time share by term", "",
             "| Term | Headcount | FTE | Credit hours | Full-time % |", "|---|---:|---:|---:|---:|"]
    for p, d, n, fte, cr, ft in q(f"""SELECT g.ACADEMIC_PERIOD, ap.ACADEMIC_PERIOD_DESC, COUNT(DISTINCT PERSON_UID),
                                   SUM(CENSUS_FTE_1), SUM(TOTAL_CREDITS), AVG(CURRENT_TIME_STATUS='FT')
                                   FROM GOVERNMENT_STUDENT g JOIN ACADEMIC_PERIOD ap USING (ACADEMIC_PERIOD)
                                   WHERE PRIMARY_PROGRAM_IND='Y' AND ENROLL_CENSUS_DATE1_IND='Y'
                                   GROUP BY 1,2 ORDER BY 1"""):
        lines.append(f"| {d} | {n:,} | {fte:,.1f} | {cr:,.0f} | {ft:.1%} |")
    undup = q(f"SELECT COUNT(DISTINCT PERSON_UID) {base}")[0][0]
    e12 = q("SELECT COUNT(*) FROM v_e12_student")[0][0]
    lines += ["", f"- **Unduplicated headcount, all five terms:** {undup:,} (Headcount with no term filter: "
              "DISTINCTCOUNT does not double-count a student enrolled in several terms)",
              f"- **Unduplicated headcount, Summer 2025 - Spring 2026 (the IPEDS 12-month window):** {e12:,} "
              "(filter DimTerm[InE12Window] = 1; matches v_e12_student / the E12 survey)", ""]
    f24 = q(f"SELECT COUNT(DISTINCT PERSON_UID) {base} AND ACADEMIC_PERIOD='202430'")[0][0]
    f25 = q(f"SELECT COUNT(DISTINCT PERSON_UID) {base} AND ACADEMIC_PERIOD='202530'")[0][0]
    lines += ["## Year over year", "", f"- Fall 2025 vs Fall 2024: {f25:,} vs {f24:,} = "
              f"{f25 - f24:+,} ({(f25 - f24) / f24:+.1%})", ""]
    coh, ret = q("""WITH cohort AS (SELECT g.PERSON_UID FROM GOVERNMENT_STUDENT g JOIN PROGRAM pr USING (PROGRAM)
                     WHERE g.ACADEMIC_PERIOD='202430' AND g.STUDENT_LEVEL='UG' AND g.STUDENT_POPULATION='F'
                       AND g.CURRENT_TIME_STATUS='FT' AND pr.DEGREE_SEEKING_IND='Y'
                       AND g.PRIMARY_PROGRAM_IND='Y' AND g.ENROLL_CENSUS_DATE1_IND='Y')
                   SELECT (SELECT COUNT(*) FROM cohort),
                          (SELECT COUNT(DISTINCT c.PERSON_UID) FROM cohort c JOIN GOVERNMENT_STUDENT g
                             ON g.PERSON_UID=c.PERSON_UID AND g.ACADEMIC_PERIOD='202530'
                            AND g.ENROLL_CENSUS_DATE1_IND='Y')""")[0]
    lines += ["## Fall-to-fall retention (first-time, full-time, degree-seeking undergraduates)", "",
              f"- Fall 2024 cohort: **{coh:,}**; enrolled again Fall 2025: **{ret:,}**; rate **{ret / coh:.1%}**",
              "- Fall 2025 cohort has no next fall in the data, so its rate is blank (not 0%).", "",
              "Retention by college of entry (Fall 2024 cohort):", "",
              "| College | Cohort | Retained | Rate |", "|---|---:|---:|---:|"]
    for col, n, r in q("""WITH cohort AS (SELECT g.PERSON_UID, pr.COLLEGE_DESC FROM GOVERNMENT_STUDENT g
                            JOIN PROGRAM pr USING (PROGRAM)
                            WHERE g.ACADEMIC_PERIOD='202430' AND g.STUDENT_LEVEL='UG' AND g.STUDENT_POPULATION='F'
                              AND g.CURRENT_TIME_STATUS='FT' AND pr.DEGREE_SEEKING_IND='Y')
                          SELECT COLLEGE_DESC, COUNT(*), SUM(EXISTS(SELECT 1 FROM GOVERNMENT_STUDENT g
                                   WHERE g.PERSON_UID=cohort.PERSON_UID AND g.ACADEMIC_PERIOD='202530'))
                          FROM cohort GROUP BY 1 ORDER BY 2 DESC"""):
        lines.append(f"| {col} | {n} | {r} | {r / n:.1%} |")
    lines += ["", "## Course outcomes by term (registrations)", "",
              "| Term | Graded registrations | Term GPA | DFW rate |", "|---|---:|---:|---:|"]
    for d, g, gpa, dfw in q("""SELECT ap.ACADEMIC_PERIOD_DESC,
                                 SUM(sc.REGISTRATION_STATUS='RE' AND sc.FINAL_GRADE IN ('A','B','C','D','F')),
                                 SUM(CASE WHEN sc.REGISTRATION_STATUS='RE' AND sc.FINAL_GRADE IN ('A','B','C','D','F') THEN sc.QUALITY_POINTS END)
                                   / SUM(CASE WHEN sc.REGISTRATION_STATUS='RE' AND sc.FINAL_GRADE IN ('A','B','C','D','F') THEN sc.COURSE_CREDITS END),
                                 1.0 * SUM(sc.FINAL_GRADE IN ('D','F') OR sc.REGISTRATION_STATUS='RW')
                                   / NULLIF(SUM((sc.REGISTRATION_STATUS='RE' AND sc.FINAL_GRADE IN ('A','B','C','D','F'))
                                                OR sc.REGISTRATION_STATUS='RW'), 0)
                               FROM STUDENT_COURSE sc JOIN ACADEMIC_PERIOD ap USING (ACADEMIC_PERIOD)
                               GROUP BY ap.ACADEMIC_PERIOD ORDER BY ap.ACADEMIC_PERIOD"""):
        lines.append(f"| {d} | {g:,} | {gpa:.2f} | {dfw:.1%} |" if gpa else
                     f"| {d} | 0 | blank (term in progress) | blank - no grades yet, so the measure returns BLANK, not {dfw:.0%} |")
    tot = q("""SELECT 1.0 * SUM(FINAL_GRADE IN ('D','F') OR REGISTRATION_STATUS='RW')
                      / SUM((REGISTRATION_STATUS='RE' AND FINAL_GRADE IN ('A','B','C','D','F')) OR REGISTRATION_STATUS='RW')
               FROM STUDENT_COURSE WHERE ACADEMIC_PERIOD IN
                    (SELECT ACADEMIC_PERIOD FROM STUDENT_COURSE WHERE FINAL_GRADE IS NOT NULL)""")[0][0]
    lines += ["", f"- **All-terms DFW rate (graded terms only): {tot:.1%}** - the Total row. Spring 2026's "
              "withdrawals are left out until its grades are posted."]
    lines += ["", "## Awards", "", "| Award level | Count |", "|---|---:|"]
    for k, n in q("SELECT AWARD_CATEGORY, COUNT(*) FROM ACADEMIC_OUTCOME WHERE STATUS='AW' GROUP BY 1 ORDER BY 1"):
        lines.append(f"| {AWARD.get(k, k)} | {n} |")
    bad = q(f"SELECT COUNT(*) {base} AND PRIM_ETHNICITY_CATEGORY = 0")[0][0]
    xx = q(f"SELECT COUNT(*) {base} AND STUDENT_CLASSIFICATION = 'XX'")[0][0]
    lines += ["", "## Data quality", "",
              f"- Student-terms with race/ethnicity category 0 (invalid for IPEDS): **{bad}**",
              f"- Student-terms with classification XX (no HEI rank): **{xx}**",
              f"- Planted defects in DataDefect: **{counts['DataDefect']}**", "",
              "## Row counts", "", "| Table | Rows |", "|---|---:|"]
    lines += [f"| {k} | {v:,} |" for k, v in counts.items()]
    (OUT.parent / "expected-values.md").write_text("\n".join(lines) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
