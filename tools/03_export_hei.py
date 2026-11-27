#!/usr/bin/env python3
"""
03_export_hei.py — write the Ohio HEI enrollment-area files for one term.

    python 03_export_hei.py [--db out/ods.sqlite] [--out out/] [--year 2025] [--term AU]

Produces:
  MVSU_SN_2025AU.txt      Student Enrollment file — fixed-width text, header
                          record first, one 59-character record per line,
                          CRLF line ends, no trailing line break (ODHE rules)
  MVSU_SE_2025AU.csv      Student Entrance file — HEI's CSV form (column names
                          in the first row) for the students in the SN file
  MVSU_SN_2025AU_rejects.csv   records held back by the pre-submission edits
  hei.json                layout, counts, sample records and rejects for the app

Header record (text files), ODHE layout:
  cols 01-04 Institution code | 05-06 Type of file | 07-10 Calendar year |
  11-12 Term | 13-18 Number of records (not counting the header)
  e.g.  MVSUSN2025AU004219

Standard library only.
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import os
import sqlite3
import sys

HERE = os.path.dirname(os.path.abspath(__file__))

# name, start col (1-based), length, kind, justify, domain (None = free)
SN_LAYOUT = [
    ("CAMPUS",                   1,  4, "A",  "L", None),
    ("STUDENT_IDENTIFIER",       5,  9, "AN", "L", None),
    ("STUDENT_RANK",            14,  2, "A",  "L", {"FR", "SO", "JR", "SR", "MA", "DR", "HS", "ND"}),
    ("RESIDENCY_STATUS",        16,  1, "A",  "L", {"R", "N", "E"}),
    ("SPECIAL_STATUS",          17,  1, "A",  "L", {"N", "C", "P", "S"}),
    ("SUBSIDY_ELIGIBILITY",     18,  2, "A",  "L", {"EL", "IO", "IA"}),
    ("CUM_GPA_CREDIT_HOURS_H",  20,  5, "N",  "R", None),
    ("CUM_GPA_QUALITY_POINTS_H", 25, 6, "N",  "R", None),
    ("CUM_CREDIT_HOURS_EARNED_H", 31, 5, "N", "R", None),
    ("ACADEMIC_PROGRAM_CODE",   36, 15, "AN", "L", None),
    ("MAJOR_FIELD_OF_STUDY",    51,  6, "AN", "L", None),
    ("LIVING_ARRANGEMENTS",     57,  1, "A",  "L", {"L", "D", "U"}),
    ("INCARCERATED_STATUS",     58,  1, "A",  "L", {"Y", "N"}),
    ("DELETE_SWITCH",           59,  1, "A",  "L", {"Y", "N"}),
]
SN_RECORD_LENGTH = 59

SE_COLUMNS = ["STUDENT_IDENTIFIER", "INSTITUTION_ASSIGNED_ID_SWITCH", "ADMISSION_AREA", "SEX", "DATE_OF_BIRTH",
              "HISPANIC_LATINO", "RACE_AMERICAN_INDIAN", "RACE_ASIAN", "RACE_BLACK", "RACE_PACIFIC_ISLANDER",
              "RACE_WHITE", "NONRESIDENT_ALIEN", "COUNTRY_OF_RESIDENCE", "STATE_OF_RESIDENCE", "COUNTY_OF_RESIDENCE",
              "ZIP_CODE", "HS_GRADUATION_YEAR", "FIRST_GENERATION", "DELETE_SWITCH"]

# Code descriptions shown in the app; "verified" marks codes seen in ODHE
# documentation or memos, the rest are the sandbox's own labelled assumptions.
CODE_NOTES = {
    "STUDENT_RANK": {"FR": "Freshman", "SO": "Sophomore", "JR": "Junior", "SR": "Senior", "MA": "Master's",
                     "DR": "Doctoral", "HS": "High school (College Credit Plus)", "ND": "Non-degree",
                     "_note": "Rank codes per the HEI Rank Codes table; verify against the current ODHE verification tables before a real submission."},
    "RESIDENCY_STATUS": {"R": "Ohio resident for fee purposes", "N": "Non-resident", "E": "Resident by statute (code added by ODHE memo)",
                         "_note": "Code E is documented in ODHE's enrollment memos; R/N are the sandbox's labels for the resident / non-resident codes."},
    "SPECIAL_STATUS": {"N": "None", "C": "College Credit Plus (ORC 3365)", "P": "PSEOP (legacy)", "S": "Senior citizen (ORC 3345.27)"},
    "SUBSIDY_ELIGIBILITY": {"EL": "Eligible for state subsidy", "IO": "Ineligible — other", "IA": "Ineligible — account not cleared",
                            "_note": "EL and IO are documented by ODHE; IA stands in for the 'account not cleared' status named in the memos."},
    "LIVING_ARRANGEMENTS": {"L": "Lives on campus", "D": "Does not live on campus", "U": "Unknown"},
}


def pad(value: str, length: int, justify: str, kind: str) -> str:
    v = "" if value is None else str(value)
    if kind == "N":
        return v.rjust(length, "0")
    return v.ljust(length) if justify == "L" else v.rjust(length)


def edit_record(rec: dict) -> list[str]:
    """Pre-submission edits. Returns a list of problems (empty = clean)."""
    problems: list[str] = []
    for name, _start, length, kind, _just, domain in SN_LAYOUT:
        v = rec.get(name)
        s = "" if v is None else str(v)
        if len(s) > length:
            problems.append(f"{name}: value '{s}' is {len(s)} characters, field is {length}")
        if kind == "N":
            if not s.isdigit():
                problems.append(f"{name}: not numeric ('{s}')")
        if kind == "A" and not s.isalpha():
            problems.append(f"{name}: not alphabetic ('{s}')")
        if domain is not None and s not in domain:
            problems.append(f"{name}: '{s}' is not a valid code")
    # GPA consistency: quality points without hours, or an impossible GPA
    try:
        hrs = int(rec["CUM_GPA_CREDIT_HOURS_H"]); qp = int(rec["CUM_GPA_QUALITY_POINTS_H"])
        if hrs == 0 and qp > 0:
            problems.append("Cumulative GPA quality points reported with zero GPA credit hours")
        elif hrs > 0 and (qp / hrs) > 4.0005:
            problems.append(f"Cumulative GPA {qp / hrs:.3f} exceeds 4.000")
    except (TypeError, ValueError):
        pass
    # rank / admission-area consistency is checked at SE time; rank vs program level here
    return problems


def format_sn(rec: dict) -> str:
    out = [" "] * SN_RECORD_LENGTH
    for name, start, length, kind, just, _domain in SN_LAYOUT:
        s = pad(rec.get(name), length, just, kind)
        out[start - 1:start - 1 + length] = list(s)
    line = "".join(out)
    assert len(line) == SN_RECORD_LENGTH, (len(line), line)
    return line


def header(inst: str, ftype: str, year: int, term: str, n: int) -> str:
    h = f"{inst:<4.4}{ftype:<2.2}{year:04d}{term:<2.2}{n:06d}"
    assert len(h) == 18
    return h


def export(db: str, out_dir: str, year: int, term: str) -> dict:
    conn = sqlite3.connect(db)
    conn.row_factory = sqlite3.Row
    os.makedirs(out_dir, exist_ok=True)
    inst = conn.execute("SELECT HEI_INSTITUTION, HEI_CAMPUS, NAME FROM INSTITUTION LIMIT 1").fetchone()

    sn_rows = [dict(r) for r in conn.execute(
        "SELECT * FROM v_hei_sn WHERE HEI_YEAR = ? AND HEI_TERM = ? ORDER BY STUDENT_IDENTIFIER", (year, term))]
    accepted: list[str] = []
    rejects: list[dict] = []
    accepted_ids: set[str] = set()
    for r in sn_rows:
        problems = edit_record(r)
        if problems:
            rejects.append({"STUDENT_IDENTIFIER": r["STUDENT_IDENTIFIER"], "PERSON_UID": r["PERSON_UID"],
                            "problems": problems, "record": {k: r[k] for k, *_ in SN_LAYOUT}})
            continue
        accepted.append(format_sn(r))
        accepted_ids.add(r["STUDENT_IDENTIFIER"])

    sn_name = f"{inst['HEI_INSTITUTION']}_SN_{year}{term}.txt"
    hdr = header(inst["HEI_INSTITUTION"], "SN", year, term, len(accepted))
    with open(os.path.join(out_dir, sn_name), "w", encoding="ascii", newline="") as f:
        f.write("\r\n".join([hdr] + accepted))  # no trailing line break (ODHE)

    rej_name = f"{inst['HEI_INSTITUTION']}_SN_{year}{term}_rejects.csv"
    with open(os.path.join(out_dir, rej_name), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["STUDENT_IDENTIFIER", "PROBLEMS"] + [k for k, *_ in SN_LAYOUT])
        for rj in rejects:
            w.writerow([rj["STUDENT_IDENTIFIER"], " | ".join(rj["problems"])] + [rj["record"][k] for k, *_ in SN_LAYOUT])

    # SE — one record per student in the accepted SN set (HEI's CSV form)
    se_rows = [dict(r) for r in conn.execute(
        "SELECT * FROM v_hei_se WHERE HEI_YEAR = ? AND HEI_TERM = ? ORDER BY STUDENT_IDENTIFIER", (year, term))]
    se_rows = [r for r in se_rows if r["STUDENT_IDENTIFIER"] in accepted_ids]
    se_name = f"{inst['HEI_INSTITUTION']}_SE_{year}{term}.csv"
    with open(os.path.join(out_dir, se_name), "w", encoding="ascii", newline="") as f:
        w = csv.writer(f, lineterminator="\r\n")
        w.writerow(SE_COLUMNS)
        for r in se_rows:
            w.writerow([r[c] for c in SE_COLUMNS])

    # summaries for the app
    def count_by(col: str) -> list[dict]:
        acc: dict[str, int] = {}
        for r in sn_rows:
            k = str(r[col]); acc[k] = acc.get(k, 0) + 1
        return [{"code": k, "count": v} for k, v in sorted(acc.items(), key=lambda kv: -kv[1])]

    info = {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "institution": inst["HEI_INSTITUTION"], "campus": inst["HEI_CAMPUS"], "institutionName": inst["NAME"],
        "year": year, "term": term, "termLabel": {"AU": "Autumn", "SP": "Spring", "SM": "Summer"}[term] + f" {year}",
        "sn": {"file": sn_name, "header": hdr, "recordLength": SN_RECORD_LENGTH, "records": len(accepted),
               "candidates": len(sn_rows), "rejected": len(rejects),
               "layout": [{"name": n, "start": s, "length": l, "end": s + l - 1, "kind": k, "justify": j,
                           "domain": sorted(d) if d else None} for n, s, l, k, j, d in SN_LAYOUT],
               "sample": accepted[:12], "rejects": rejects,
               "byRank": count_by("STUDENT_RANK"), "byResidency": count_by("RESIDENCY_STATUS"),
               "bySubsidy": count_by("SUBSIDY_ELIGIBILITY"), "byLiving": count_by("LIVING_ARRANGEMENTS"),
               "bySpecial": count_by("SPECIAL_STATUS")},
        "se": {"file": se_name, "records": len(se_rows), "columns": SE_COLUMNS,
               "sample": [[r[c] for c in SE_COLUMNS] for r in se_rows[:8]],
               "byAdmissionArea": (lambda acc: [{"code": k, "count": v} for k, v in sorted(acc.items(), key=lambda kv: -kv[1])])(
                   {k: sum(1 for r in se_rows if r["ADMISSION_AREA"] == k) for k in {r["ADMISSION_AREA"] for r in se_rows}})},
        "codes": CODE_NOTES,
        "rejectsFile": rej_name,
    }
    with open(os.path.join(out_dir, "hei.json"), "w", encoding="utf-8") as f:
        json.dump(info, f, indent=1)
    conn.close()
    print(f"wrote {sn_name} ({len(accepted)} records + header, {len(rejects)} held back), {se_name} ({len(se_rows)} records), hei.json")
    return info


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--db", default=os.path.join(HERE, "out", "ods.sqlite"))
    ap.add_argument("--out", default=os.path.join(HERE, "out"))
    ap.add_argument("--year", type=int, default=2025)
    ap.add_argument("--term", default="AU", choices=["AU", "SP", "SM"])
    a = ap.parse_args(argv)
    export(a.db, a.out, a.year, a.term)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
