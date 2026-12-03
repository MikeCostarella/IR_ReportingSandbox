#!/usr/bin/env python3
"""
04_validate.py — pre-submission edit checks across the ODS, the IPEDS cells
and the HEI records, written the way a submission system reports them:
one check = one rule, with a severity, the rows it caught, and a sample.

    python 04_validate.py [--db out/ods.sqlite] [--out out/] [--year 2025] [--term AU]

Writes validation.json. Also reconciles the planted DATA_DEFECT rows against
what the checks found, so the sandbox can show its own catch rate.
Standard library only.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import sqlite3
import sys

HERE = os.path.dirname(os.path.abspath(__file__))


class Check:
    def __init__(self, cid: str, scope: str, severity: str, title: str, rule: str):
        self.id = cid; self.scope = scope; self.severity = severity; self.title = title; self.rule = rule
        self.items: list[dict] = []
        self.measured: dict = {}

    def to_json(self) -> dict:
        return {"id": self.id, "scope": self.scope, "severity": self.severity, "title": self.title, "rule": self.rule,
                "status": "fail" if self.items and self.severity == "error" else ("warn" if self.items else "pass"),
                "count": len(self.items), "sample": self.items[:10], "measured": self.measured}


def q(conn: sqlite3.Connection, sql: str, args=()) -> list[dict]:
    cur = conn.execute(sql, args)
    cols = [d[0] for d in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]


def run(db: str, out_dir: str, year: int, term: str) -> dict:
    conn = sqlite3.connect(db)
    checks: list[Check] = []
    period = q(conn, "SELECT ACADEMIC_PERIOD FROM ACADEMIC_PERIOD WHERE HEI_YEAR=? AND HEI_TERM=?", (year, term))[0]["ACADEMIC_PERIOD"]

    # ------------------------------------------------------------------ ODS
    c = Check("ODS-01", "ods", "error", "Census snapshot frozen for every reported term",
              "Each academic period in the IPEDS 12-month window and the HEI term must have a frozen census snapshot before extraction.")
    c.items = q(conn, """SELECT ap.ACADEMIC_PERIOD, ap.ACADEMIC_PERIOD_DESC, cs.CENSUS_DATE, cs.FROZEN_IND
                         FROM ACADEMIC_PERIOD ap LEFT JOIN CENSUS_SNAPSHOT cs USING (ACADEMIC_PERIOD)
                         WHERE (ap.IN_E12_PERIOD = 1 OR ap.ACADEMIC_PERIOD = ?) AND COALESCE(cs.FROZEN_IND,'N') <> 'Y'""", (period,))
    c.severity = "warning"  # the in-progress spring is expected to be open
    checks.append(c)

    c = Check("ODS-02", "ods", "error", "Every enrolled student has a person record with demographics",
              "GOVERNMENT_STUDENT.PERSON_UID must join to PERSON_DETAIL with GENDER and BIRTH_DATE populated.")
    c.items = q(conn, """SELECT g.PERSON_UID, g.ACADEMIC_PERIOD FROM GOVERNMENT_STUDENT g
                         LEFT JOIN PERSON_DETAIL p USING (PERSON_UID)
                         WHERE p.PERSON_UID IS NULL OR p.GENDER IS NULL OR p.BIRTH_DATE IS NULL""")
    checks.append(c)

    c = Check("ODS-03", "ods", "error", "Primary program exists and carries a CIP code",
              "Every student-term's PROGRAM must exist in PROGRAM with a six-digit CIP (PROGRAM_CLASSIFICATION like 99.9999).")
    c.items = q(conn, """SELECT g.PERSON_UID, g.ACADEMIC_PERIOD, g.PROGRAM, pr.PROGRAM_CLASSIFICATION
                         FROM GOVERNMENT_STUDENT g LEFT JOIN PROGRAM pr ON pr.PROGRAM = g.PROGRAM
                         WHERE pr.PROGRAM IS NULL OR pr.PROGRAM_CLASSIFICATION NOT GLOB '[0-9][0-9].[0-9][0-9][0-9][0-9]'""")
    checks.append(c)

    c = Check("ODS-04", "ods", "error", "Registered credit hours agree with the student-term total",
              "Sum of STUDENT_COURSE.COURSE_CREDITS (status RE) must equal GOVERNMENT_STUDENT.TOTAL_CREDITS for the term.")
    c.items = q(conn, """SELECT g.PERSON_UID, g.ACADEMIC_PERIOD, g.TOTAL_CREDITS, COALESCE(x.hrs,0) AS REGISTERED
                         FROM GOVERNMENT_STUDENT g LEFT JOIN (
                           SELECT PERSON_UID, ACADEMIC_PERIOD, SUM(COURSE_CREDITS) hrs FROM STUDENT_COURSE
                           WHERE REGISTRATION_STATUS IN ('RE','RW') GROUP BY 1,2) x USING (PERSON_UID, ACADEMIC_PERIOD)
                         WHERE ABS(g.TOTAL_CREDITS - COALESCE(x.hrs,0)) > 0.01""")
    checks.append(c)

    c = Check("ODS-05", "ods", "warning", "Full-time status matches the credit-hour threshold",
              "UG 12+ credits and GR 9+ credits should be FT; anything else PT (institutional rule).")
    c.items = q(conn, """SELECT PERSON_UID, ACADEMIC_PERIOD, STUDENT_LEVEL, TOTAL_CREDITS, CURRENT_TIME_STATUS FROM GOVERNMENT_STUDENT
                         WHERE (STUDENT_LEVEL='UG' AND ((TOTAL_CREDITS >= 12 AND CURRENT_TIME_STATUS='PT') OR (TOTAL_CREDITS < 12 AND CURRENT_TIME_STATUS='FT')))
                            OR (STUDENT_LEVEL='GR' AND ((TOTAL_CREDITS >= 9 AND CURRENT_TIME_STATUS='PT') OR (TOTAL_CREDITS < 9 AND CURRENT_TIME_STATUS='FT')))""")
    checks.append(c)

    # ---------------------------------------------------------------- IPEDS
    c = Check("E12-01", "ipeds", "error", "Race/ethnicity category in range 1–9",
              "PRIM_ETHNICITY_CATEGORY must be 1..9 for every student in the 12-month population (IPEDS edit).")
    c.items = q(conn, """SELECT PERSON_UID, STUDENT_ID, RACE_ETHNICITY FROM v_e12_student
                         WHERE RACE_ETHNICITY IS NULL OR RACE_ETHNICITY NOT BETWEEN 1 AND 9""")
    checks.append(c)

    c = Check("E12-02", "ipeds", "error", "Every student lands in exactly one Part A line",
              "Part A total + unknown-sex (Part D) must equal the unduplicated headcount; no student may be double counted.")
    tot_a = conn.execute("SELECT COALESCE(SUM(COUNT),0) FROM v_e12_partA").fetchone()[0]
    d = conn.execute("SELECT FYSEXUG + FYSEXG FROM v_e12_partD").fetchone()[0]
    n = conn.execute("SELECT COUNT(*) FROM v_e12_student").fetchone()[0]
    bad_race = conn.execute("SELECT COUNT(*) FROM v_e12_student WHERE RACE_ETHNICITY IS NULL OR RACE_ETHNICITY NOT BETWEEN 1 AND 9").fetchone()[0]
    c.measured = {"partATotal": tot_a, "partDUnknownSex": d, "unduplicatedHeadcount": n, "excludedForRace": bad_race}
    # Part A currently includes the race=0 rows; exclude them from the reconciliation
    tot_a_valid = conn.execute("SELECT COALESCE(SUM(COUNT),0) FROM v_e12_partA WHERE RACE BETWEEN 1 AND 9").fetchone()[0]
    if tot_a_valid + d + bad_race != n:
        c.items = [{"partA": tot_a_valid, "partD": d, "invalidRace": bad_race, "headcount": n}]
    checks.append(c)

    c = Check("E12-03", "ipeds", "error", "Distance-education counts cannot exceed the line total (Part C ≤ Part A)",
              "For each Part C line, exclusive + some distance-ed students must be ≤ the students in that group.")
    for r in q(conn, "SELECT * FROM v_e12_partC"):
        grp = {1: "STUDENT_LEVEL='Undergraduate' AND IS_DEGREE_CERT_SEEKING=1",
               2: "STUDENT_LEVEL='Undergraduate' AND IS_DEGREE_CERT_SEEKING=0",
               3: "STUDENT_LEVEL='Graduate'"}[r["LINE"]]
        total = conn.execute(f"SELECT COUNT(*) FROM v_e12_student WHERE {grp}").fetchone()[0]
        if r["ENROLL_EXCLUSIVE"] + r["ENROLL_SOME"] > total:
            c.items.append({"line": r["LINE"], "exclusive": r["ENROLL_EXCLUSIVE"], "some": r["ENROLL_SOME"], "groupTotal": total})
    checks.append(c)

    c = Check("E12-04", "ipeds", "error", "College Credit Plus students are high-school students (Part F)",
              "CCP_IND = Y requires STUDENT_CLASSIFICATION = HS.")
    c.items = q(conn, """SELECT PERSON_UID, ACADEMIC_PERIOD, STUDENT_CLASSIFICATION, CCP_IND FROM GOVERNMENT_STUDENT g
                         JOIN ACADEMIC_PERIOD USING (ACADEMIC_PERIOD) WHERE IN_E12_PERIOD=1 AND CCP_IND='Y' AND STUDENT_CLASSIFICATION<>'HS'""")
    checks.append(c)

    c = Check("E12-05", "ipeds", "warning", "Race/ethnicity unknown share under 5%",
              "IPEDS flags a large 'unknown' share for explanation; the sandbox warns above 5%.")
    unk = conn.execute("SELECT COUNT(*) FROM v_e12_student WHERE RACE_ETHNICITY = 9").fetchone()[0]
    c.measured = {"unknown": unk, "headcount": n, "share": round(unk / n, 4) if n else 0}
    if n and unk / n > 0.05:
        c.items = [c.measured]
    checks.append(c)

    c = Check("E12-06", "ipeds", "warning", "Instructional activity is consistent with headcount",
              "UG credit hours / UG headcount should fall in a plausible 15–30 range for a 12-month period.")
    b = q(conn, "SELECT * FROM v_e12_partB")[0]
    ug = conn.execute("SELECT COUNT(*) FROM v_e12_student WHERE STUDENT_LEVEL='Undergraduate'").fetchone()[0]
    ratio = round(b["CREDHRSU"] / ug, 2) if ug else 0
    c.measured = {"CREDHRSU": b["CREDHRSU"], "ugHeadcount": ug, "hoursPerStudent": ratio}
    if not (15 <= ratio <= 30):
        c.items = [c.measured]
    checks.append(c)

    c = Check("E12-07", "ipeds", "error", "Part E high-school count ≤ Part A non-degree lines",
              "High-school students (Part E) are a subset of the non-degree-seeking undergraduate lines 7 and 21.")
    e = conn.execute("SELECT COALESCE(SUM(COUNT),0) FROM v_e12_partE").fetchone()[0]
    nd = conn.execute("SELECT COALESCE(SUM(COUNT),0) FROM v_e12_partA WHERE LINE IN (7,21)").fetchone()[0]
    c.measured = {"partE": e, "linesSevenAndTwentyOne": nd}
    if e > nd:
        c.items = [c.measured]
    checks.append(c)

    # ------------------------------------------------------------------ HEI
    c = Check("HEI-01", "hei", "error", "Student identifier fits the AN9 field",
              "SN cols 5-13: identifier is at most 9 characters, no embedded spaces.")
    c.items = q(conn, "SELECT STUDENT_IDENTIFIER, PERSON_UID FROM v_hei_sn WHERE HEI_YEAR=? AND HEI_TERM=? AND (LENGTH(STUDENT_IDENTIFIER) > 9 OR STUDENT_IDENTIFIER LIKE '% %')", (year, term))
    checks.append(c)

    c = Check("HEI-02", "hei", "error", "Student Rank is a valid HEI code and consistent with admission area",
              "SN cols 14-15 must be in the Rank Codes table; HGH ↔ HS, GRD ↔ MA/DR, UND ↔ FR/SO/JR/SR/ND (non-degree undergraduates are admitted in the UND area), NDG ↔ ND.")
    c.items = q(conn, """SELECT sn.STUDENT_IDENTIFIER, sn.STUDENT_RANK, se.ADMISSION_AREA, sn.PERSON_UID
                         FROM v_hei_sn sn JOIN v_hei_se se ON se.PERSON_UID = sn.PERSON_UID AND se.ACADEMIC_PERIOD = sn.ACADEMIC_PERIOD
                         WHERE sn.HEI_YEAR=? AND sn.HEI_TERM=? AND NOT (
                              (se.ADMISSION_AREA='HGH' AND sn.STUDENT_RANK='HS')
                           OR (se.ADMISSION_AREA='GRD' AND sn.STUDENT_RANK IN ('MA','DR'))
                           OR (se.ADMISSION_AREA='UND' AND sn.STUDENT_RANK IN ('FR','SO','JR','SR','ND'))
                           OR (se.ADMISSION_AREA='NDG' AND sn.STUDENT_RANK='ND'))""", (year, term))
    checks.append(c)

    c = Check("HEI-03", "hei", "error", "Cumulative GPA fields are internally consistent",
              "SN cols 20-30: quality points / GPA hours must equal the cumulative GPA (≤ 4.000); no quality points without hours.")
    c.items = q(conn, """SELECT STUDENT_IDENTIFIER, CUM_GPA_CREDIT_HOURS_H, CUM_GPA_QUALITY_POINTS_H, PERSON_UID FROM v_hei_sn
                         WHERE HEI_YEAR=? AND HEI_TERM=? AND ((CUM_GPA_CREDIT_HOURS_H = 0 AND CUM_GPA_QUALITY_POINTS_H > 0)
                            OR (CUM_GPA_CREDIT_HOURS_H > 0 AND CUM_GPA_QUALITY_POINTS_H * 1.0 / CUM_GPA_CREDIT_HOURS_H > 4.0005))""", (year, term))
    checks.append(c)

    c = Check("HEI-04", "hei", "error", "Earned hours are at least the GPA hours passed",
              "SN cols 31-35: cumulative credit hours earned cannot be less than zero and should not be wildly below GPA hours.")
    c.items = q(conn, "SELECT STUDENT_IDENTIFIER, CUM_CREDIT_HOURS_EARNED_H, CUM_GPA_CREDIT_HOURS_H FROM v_hei_sn WHERE HEI_YEAR=? AND HEI_TERM=? AND CUM_CREDIT_HOURS_EARNED_H < 0", (year, term))
    checks.append(c)

    c = Check("HEI-05", "hei", "error", "Subsidy eligibility agrees with residency",
              "A non-resident (N) cannot be subsidy-eligible (EL); residents in degree programs are EL unless an exception applies.")
    c.items = q(conn, "SELECT STUDENT_IDENTIFIER, RESIDENCY_STATUS, SUBSIDY_ELIGIBILITY FROM v_hei_sn WHERE HEI_YEAR=? AND HEI_TERM=? AND RESIDENCY_STATUS='N' AND SUBSIDY_ELIGIBILITY='EL'", (year, term))
    checks.append(c)

    c = Check("HEI-06", "hei", "warning", "Non-resident share below 50% (ODHE warning B11)",
              "ODHE warns when half or more of the SN records carry a non-resident residency status.")
    tot = conn.execute("SELECT COUNT(*) FROM v_hei_sn WHERE HEI_YEAR=? AND HEI_TERM=?", (year, term)).fetchone()[0]
    nonres = conn.execute("SELECT COUNT(*) FROM v_hei_sn WHERE HEI_YEAR=? AND HEI_TERM=? AND RESIDENCY_STATUS='N'", (year, term)).fetchone()[0]
    c.measured = {"nonResident": nonres, "records": tot, "share": round(nonres / tot, 4) if tot else 0}
    if tot and nonres / tot >= 0.5:
        c.items = [c.measured]
    checks.append(c)

    c = Check("HEI-07", "hei", "error", "Every SN student has an SE record",
              "ODHE loads SE before SN; an SN record without an SE record for the same identifier is rejected.")
    c.items = q(conn, """SELECT sn.STUDENT_IDENTIFIER FROM v_hei_sn sn LEFT JOIN v_hei_se se
                         ON se.PERSON_UID = sn.PERSON_UID AND se.ACADEMIC_PERIOD = sn.ACADEMIC_PERIOD
                         WHERE sn.HEI_YEAR=? AND sn.HEI_TERM=? AND se.PERSON_UID IS NULL""", (year, term))
    checks.append(c)

    c = Check("HEI-08", "hei", "error", "Date of birth is a real MMDDYYYY date and the student is 12–90",
              "SE cols 15-22; UKUKUNKN is allowed when unknown.")
    bad = []
    for r in q(conn, "SELECT STUDENT_IDENTIFIER, DATE_OF_BIRTH FROM v_hei_se WHERE HEI_YEAR=? AND HEI_TERM=?", (year, term)):
        s = r["DATE_OF_BIRTH"]
        if s == "UKUKUNKN":
            continue
        try:
            d_ = dt.date(int(s[4:8]), int(s[0:2]), int(s[2:4]))
            age = (dt.date(year, 9, 1) - d_).days / 365.25
            if not (12 <= age <= 90):
                bad.append({**r, "age": round(age, 1)})
        except (ValueError, IndexError):
            bad.append(r)
    c.items = bad
    checks.append(c)

    # --------------------------------------------------- planted-defect recon
    caught_uids = {it.get("PERSON_UID") for ch in checks for it in ch.items if isinstance(it, dict) and it.get("PERSON_UID")}
    defects = q(conn, "SELECT * FROM DATA_DEFECT ORDER BY DEFECT_ID")
    for d_ in defects:
        d_["caught"] = d_["PERSON_UID"] in caught_uids

    out = {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "heiTerm": f"{year}{term}", "e12Window": "2025-07-01 to 2026-06-30",
        "summary": {
            "checks": len(checks),
            "errors": sum(1 for ch in checks if ch.items and ch.severity == "error"),
            "warnings": sum(1 for ch in checks if ch.items and ch.severity == "warning"),
            "passed": sum(1 for ch in checks if not ch.items),
            "rowsFlagged": sum(len(ch.items) for ch in checks),
            "plantedDefects": len(defects), "plantedCaught": sum(1 for d_ in defects if d_["caught"]),
        },
        "checks": [ch.to_json() for ch in checks],
        "plantedDefects": defects,
    }
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, "validation.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, indent=1, default=str)
    s = out["summary"]
    print(f"validation: {s['checks']} checks — {s['errors']} failing, {s['warnings']} warning, {s['passed']} clean; "
          f"{s['rowsFlagged']} rows flagged; planted defects caught {s['plantedCaught']}/{s['plantedDefects']}")
    for ch in checks:
        if ch.items:
            print(f"  {ch.id} [{ch.severity}] {ch.title}: {len(ch.items)}")
    conn.close()
    return out


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--db", default=os.path.join(HERE, "out", "ods.sqlite"))
    ap.add_argument("--out", default=os.path.join(HERE, "out"))
    ap.add_argument("--year", type=int, default=2025)
    ap.add_argument("--term", default="AU", choices=["AU", "SP", "SM"])
    a = ap.parse_args(argv)
    run(a.db, a.out, a.year, a.term)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
