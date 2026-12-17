#!/usr/bin/env python3
"""
build-data.py — run the whole pipeline and stage the results for the app.

    cd C:\\projects\\IR_ReportingSandbox\\tools
    python build-data.py            (PowerShell or cmd; Python 3.10+, no packages needed)

Steps, in order (each is its own numbered script and can be run alone):
  01_generate_ods.py      synthetic ODS -> tools/out/ods.sqlite
  02_export_ipeds_e12.py  IPEDS 12-Month Enrollment key-value file + e12.json
  03_export_hei.py        HEI SN (fixed-width) + SE (csv) files + hei.json
  04_validate.py          edit checks -> validation.json
  (this script)           dashboard.json, dictionary.json, sql.json, then
                          copies everything the app serves into
                          react-app/public/data/
  07_build_object_model.py  object_model.json for the Object Model tab
                          (run last, by this script)

The app reads only JSON and the generated text files; the SQLite database
stays in tools/out (it is 9 MB, above the PWA precache budget).
"""
from __future__ import annotations

import gzip
import datetime as dt
import importlib.util
import json
import os
import shutil
import sqlite3
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "out")
PUBLIC = os.path.normpath(os.path.join(HERE, "..", "react-app", "public", "data"))
SQL_DIR = os.path.join(HERE, "sql")
HEI_YEAR, HEI_TERM = 2025, "AU"


def load(name: str):
    spec = importlib.util.spec_from_file_location(name.replace(".py", "").replace("-", "_"), os.path.join(HERE, name))
    mod = importlib.util.module_from_spec(spec)
    assert spec.loader
    spec.loader.exec_module(mod)
    return mod


def rows(conn, sql, args=()):
    cur = conn.execute(sql, args)
    cols = [d[0] for d in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]


def dashboard(conn: sqlite3.Connection) -> dict:
    inst = rows(conn, "SELECT * FROM INSTITUTION")[0]
    terms = rows(conn, """SELECT ap.*, cs.CENSUS_DATE, cs.FROZEN_IND, cs.FROZEN_AT FROM ACADEMIC_PERIOD ap
                          LEFT JOIN CENSUS_SNAPSHOT cs USING (ACADEMIC_PERIOD) ORDER BY START_DATE""")
    headcount = rows(conn, """SELECT ACADEMIC_PERIOD, STUDENT_LEVEL, CURRENT_TIME_STATUS, COUNT(*) AS N,
                                     ROUND(SUM(CENSUS_FTE_1), 1) AS FTE, ROUND(SUM(TOTAL_CREDITS), 1) AS CREDITS
                              FROM GOVERNMENT_STUDENT WHERE PRIMARY_PROGRAM_IND='Y' AND ENROLL_CENSUS_DATE1_IND='Y'
                              GROUP BY 1,2,3 ORDER BY 1,2,3""")
    by_college = rows(conn, """SELECT g.ACADEMIC_PERIOD, pr.COLLEGE, pr.COLLEGE_DESC, g.STUDENT_LEVEL, COUNT(*) AS N
                               FROM GOVERNMENT_STUDENT g JOIN PROGRAM pr ON pr.PROGRAM = g.PROGRAM
                               WHERE g.PRIMARY_PROGRAM_IND='Y' GROUP BY 1,2,3,4 ORDER BY 1,2,4""")
    by_program = rows(conn, """SELECT pr.PROGRAM, pr.PROGRAM_DESC, pr.COLLEGE, pr.STUDENT_LEVEL, pr.DEGREE, pr.PROGRAM_CLASSIFICATION AS CIP,
                                      SUM(CASE WHEN g.ACADEMIC_PERIOD='202530' THEN 1 ELSE 0 END) AS FALL_2025,
                                      SUM(CASE WHEN g.ACADEMIC_PERIOD='202430' THEN 1 ELSE 0 END) AS FALL_2024,
                                      SUM(CASE WHEN g.ACADEMIC_PERIOD='202530' AND g.CURRENT_TIME_STATUS='FT' THEN 1 ELSE 0 END) AS FALL_2025_FT,
                                      ROUND(AVG(CASE WHEN g.ACADEMIC_PERIOD='202530' THEN g.CUMULATIVE_GPA END), 2) AS GPA_F25
                               FROM PROGRAM pr LEFT JOIN GOVERNMENT_STUDENT g ON g.PROGRAM = pr.PROGRAM AND g.PRIMARY_PROGRAM_IND='Y'
                               GROUP BY 1,2,3,4,5,6 ORDER BY FALL_2025 DESC""")
    demo = rows(conn, """SELECT g.ACADEMIC_PERIOD, g.PRIM_ETHNICITY_CATEGORY AS RACE, g.PRIM_ETHNICITY_CATEGORY_DESC AS RACE_DESC,
                                p.GENDER, COUNT(*) AS N
                         FROM GOVERNMENT_STUDENT g JOIN PERSON_DETAIL p USING (PERSON_UID)
                         WHERE g.PRIMARY_PROGRAM_IND='Y' GROUP BY 1,2,3,4 ORDER BY 1,2,4""")
    pop = rows(conn, """SELECT ACADEMIC_PERIOD, STUDENT_POPULATION, COUNT(*) AS N FROM GOVERNMENT_STUDENT
                        WHERE PRIMARY_PROGRAM_IND='Y' GROUP BY 1,2 ORDER BY 1,2""")
    residency = rows(conn, """SELECT ACADEMIC_PERIOD, RESIDENCY, COUNT(*) AS N FROM GOVERNMENT_STUDENT
                              WHERE PRIMARY_PROGRAM_IND='Y' GROUP BY 1,2 ORDER BY 1,2""")
    counties = rows(conn, """SELECT p.COUNTY, p.STATE_PROVINCE, COUNT(*) AS N FROM GOVERNMENT_STUDENT g JOIN PERSON_DETAIL p USING (PERSON_UID)
                             WHERE g.ACADEMIC_PERIOD='202530' AND p.STATE_PROVINCE <> '' GROUP BY 1,2 ORDER BY N DESC LIMIT 20""")
    de = rows(conn, """SELECT ACADEMIC_PERIOD,
                              SUM(CASE WHEN DISTANCE_ED_ALL_IND='Y' THEN 1 ELSE 0 END) AS EXCLUSIVE,
                              SUM(CASE WHEN DISTANCE_ED_SOME_IND='Y' THEN 1 ELSE 0 END) AS SOME,
                              SUM(CASE WHEN DISTANCE_ED_ALL_IND='N' AND DISTANCE_ED_SOME_IND='N' THEN 1 ELSE 0 END) AS NONE_
                       FROM GOVERNMENT_STUDENT WHERE PRIMARY_PROGRAM_IND='Y' GROUP BY 1 ORDER BY 1""")
    classif = rows(conn, """SELECT ACADEMIC_PERIOD, STUDENT_CLASSIFICATION, COUNT(*) AS N FROM GOVERNMENT_STUDENT
                            WHERE PRIMARY_PROGRAM_IND='Y' GROUP BY 1,2 ORDER BY 1,2""")
    awards = rows(conn, """SELECT ao.ACADEMIC_PERIOD, ao.AWARD_CATEGORY, ao.DEGREE, COUNT(*) AS N FROM ACADEMIC_OUTCOME ao
                           GROUP BY 1,2,3 ORDER BY 1,2,3""")
    sections = rows(conn, """SELECT ACADEMIC_PERIOD, INSTRUCTION_METHOD, COURSE_LEVEL, COUNT(*) AS SECTIONS,
                                    SUM(CREDIT_HOURS) AS CREDITS FROM COURSE_SECTION GROUP BY 1,2,3 ORDER BY 1,2,3""")
    retention = rows(conn, """
        -- first-time, full-time, degree-seeking UG in Fall 2024 who were enrolled in Fall 2025
        WITH cohort AS (
          SELECT g.PERSON_UID FROM GOVERNMENT_STUDENT g JOIN PROGRAM pr ON pr.PROGRAM = g.PROGRAM
          WHERE g.ACADEMIC_PERIOD='202430' AND g.STUDENT_LEVEL='UG' AND g.STUDENT_POPULATION='F'
            AND g.CURRENT_TIME_STATUS='FT' AND pr.DEGREE_SEEKING_IND='Y')
        SELECT (SELECT COUNT(*) FROM cohort) AS COHORT,
               (SELECT COUNT(*) FROM cohort c JOIN GOVERNMENT_STUDENT g ON g.PERSON_UID=c.PERSON_UID AND g.ACADEMIC_PERIOD='202530') AS RETAINED""")[0]
    counts = {t: conn.execute(f"SELECT COUNT(*) FROM {t}").fetchone()[0]
              for t in ["PERSON_DETAIL", "GOVERNMENT_STUDENT", "ENROLLMENT", "COURSE_SECTION", "STUDENT_COURSE", "ACADEMIC_OUTCOME", "PROGRAM"]}
    return {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "institution": inst, "terms": terms, "headcount": headcount, "byCollege": by_college, "byProgram": by_program,
        "demographics": demo, "population": pop, "residency": residency, "counties": counties, "distanceEd": de,
        "classification": classif, "awards": awards, "sections": sections, "retention": retention, "tableCounts": counts,
    }


def dictionary(conn: sqlite3.Connection) -> dict:
    tables = [r["name"] for r in rows(conn, "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")]
    views = [r["name"] for r in rows(conn, "SELECT name FROM sqlite_master WHERE type='view' ORDER BY name")]
    descriptions = {
        "INSTITUTION": "The reporting institution: IPEDS unit id and HEI institution/campus codes.",
        "ACADEMIC_PERIOD": "Banner term codes with HEI year/term equivalents and the 12-month window flag.",
        "CENSUS_SNAPSHOT": "Census date per term and whether the term's reporting data is frozen.",
        "PROGRAM": "Curriculum reference: degree, college, major, CIP code, HEI program/subject codes, degree-seeking flag.",
        "PERSON_DETAIL": "One row per person: name, birth date, sex, race/ethnicity indicators, citizenship, address (ODS PERSON_DETAIL / GOVERNMENT_STUDENT demographics).",
        "ENROLLMENT": "One row per person per term enrolled: status, time status, total credits, census indicator (ODS ENROLLMENT).",
        "GOVERNMENT_STUDENT": "One row per person per term per program: the IPEDS-oriented view — level, classification, population, time status, CIP, race rollup, residency, census FTE, cumulative GPA fields, distance-ed and College Credit Plus flags, HEI admission area and subsidy status (ODS GOVERNMENT_STUDENT).",
        "COURSE_SECTION": "One row per CRN per term: subject, number, level, credits, instruction method. A sandbox stand-in for the ODS schedule views.",
        "STUDENT_COURSE": "One row per registration: status, credits, final grade, quality points (ODS STUDENT_COURSE).",
        "ACADEMIC_OUTCOME": "One row per award conferred: program, degree, CIP, IPEDS award category (ODS ACADEMIC_OUTCOME).",
        "DATA_DEFECT": "Sandbox-only: the defects planted in the synthetic data and the edit each should trip.",
        "v_e12_student": "IPEDS 12-Month Enrollment: one row per unduplicated student with the survey attributes derived.",
        "v_e12_partA": "IPEDS E12 Part A cells: headcount by line / race / sex.",
        "v_e12_partB": "IPEDS E12 Part B: instructional activity (credit hours, doctoral FTE).",
        "v_e12_partC": "IPEDS E12 Part C: distance-education counts by group.",
        "v_e12_partD": "IPEDS E12 Part D: students of unknown sex by level.",
        "v_e12_partE": "IPEDS E12 Part E: high-school students by race / sex.",
        "v_hei_sn": "HEI Student Enrollment (SN) field values per student per term.",
        "v_hei_se": "HEI Student Entrance (SE) field values per student per term.",
    }
    out = []
    for name in tables + views:
        cols = rows(conn, f"PRAGMA table_info('{name}')")
        n = conn.execute(f"SELECT COUNT(*) FROM \"{name}\"").fetchone()[0]
        out.append({"name": name, "kind": "view" if name in views else "table", "rows": n,
                    "description": descriptions.get(name, ""),
                    "columns": [{"name": c["name"], "type": c["type"], "pk": bool(c["pk"]), "notnull": bool(c["notnull"])} for c in cols]})
    return {"objects": out}


def sql_catalog() -> dict:
    files = []
    for name in sorted(os.listdir(SQL_DIR)):
        if name.endswith(".sql"):
            with open(os.path.join(SQL_DIR, name), encoding="utf-8") as f:
                files.append({"name": name, "text": f.read()})
    return {"files": files}


DB_FILE = "ods.sqlite.gz"


def stage_database(db: str, public: str) -> dict:
    """Stage the whole database for the browser: compacted, then gzipped.

    The site loads it into memory with SQLite compiled to WebAssembly
    (react-app/public/vendor/sql-wasm.*), so the Data Dictionary can show rows
    and the SQL tab can run queries with no server. The gzip header carries no
    timestamp, so an unchanged database produces a byte-identical file.
    """
    compact = os.path.join(OUT, "ods.compact.sqlite")
    if os.path.exists(compact):
        os.remove(compact)
    conn = sqlite3.connect(db)
    conn.execute("VACUUM INTO ?", (compact,))
    conn.close()
    with open(compact, "rb") as f:
        raw = f.read()
    target = os.path.join(public, DB_FILE)
    with open(target, "wb") as out, gzip.GzipFile(filename="", fileobj=out, mode="wb", compresslevel=9, mtime=0) as gz:
        gz.write(raw)
    return {"dbFile": DB_FILE, "dbBytes": len(raw), "dbGzBytes": os.path.getsize(target)}


def main() -> int:
    gen = load("01_generate_ods.py"); e12 = load("02_export_ipeds_e12.py"); hei = load("03_export_hei.py"); val = load("04_validate.py")
    db = os.path.join(OUT, "ods.sqlite")
    gen.generate(db, 4200, 20261201)
    e12_info = e12.export(db, OUT)
    hei_info = hei.export(db, OUT, HEI_YEAR, HEI_TERM)
    val.run(db, OUT, HEI_YEAR, HEI_TERM)

    conn = sqlite3.connect(db)
    with open(os.path.join(OUT, "dashboard.json"), "w", encoding="utf-8") as f:
        json.dump(dashboard(conn), f, indent=1)
    with open(os.path.join(OUT, "dictionary.json"), "w", encoding="utf-8") as f:
        json.dump(dictionary(conn), f, indent=1)
    with open(os.path.join(OUT, "sql.json"), "w", encoding="utf-8") as f:
        json.dump(sql_catalog(), f, indent=1)
    conn.close()

    os.makedirs(PUBLIC, exist_ok=True)
    served = ["e12.json", "hei.json", "validation.json", "dashboard.json", "dictionary.json", "sql.json",
              e12_info["file"], "12MonthEnrollment_readable.csv", hei_info["sn"]["file"], hei_info["se"]["file"], hei_info["rejectsFile"]]
    for old in os.listdir(PUBLIC):
        if old.startswith("12MonthEnrollment_AllParts_"):
            os.remove(os.path.join(PUBLIC, old))
    for name in served:
        shutil.copyfile(os.path.join(OUT, name), os.path.join(PUBLIC, name))
    manifest = {"built": dt.datetime.now().astimezone().isoformat(timespec="seconds"), "files": served,
                "e12File": e12_info["file"], "snFile": hei_info["sn"]["file"], "seFile": hei_info["se"]["file"], "rejectsFile": hei_info["rejectsFile"]}
    manifest.update(stage_database(db, PUBLIC))
    with open(os.path.join(PUBLIC, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=1)
    print(f"staged {len(served) + 2} files into {PUBLIC}")
    load("07_build_object_model.py").main()
    return 0


if __name__ == "__main__":
    sys.exit(main())
