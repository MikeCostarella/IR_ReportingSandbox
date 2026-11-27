#!/usr/bin/env python3
"""
02_export_ipeds_e12.py — write the IPEDS 12-Month Enrollment upload file.

    python 02_export_ipeds_e12.py [--db out/ods.sqlite] [--out out/]

Produces, from the v_e12_* views:
  12MonthEnrollment_AllParts_<date>.txt   key-value pair upload file
  12MonthEnrollment_readable.csv          the same cells as a flat table
  e12.json                                cells + per-part totals for the app

Key-value pair format (IPEDS "Key Value Pair File (*.txt)"): one line per
survey cell, comma-separated KEY=VALUE pairs, always starting with
UNITID, SURVSECT and PART. Lines for this component:

  Part A  UNITID=999999,SURVSECT=E1D,PART=A,LINE=1,RACE=2,SEX=1,COUNT=26
  Part B  UNITID=999999,SURVSECT=E1D,PART=B,CREDHRSU=95942,CONTHRS=0,CREDHRSG=8341,RDOCFTE=25.28
  Part C  UNITID=999999,SURVSECT=E1D,PART=C,LINE=1,ENROLL_EXCLUSIVE=51,ENROLL_SOME=3018
  Part D  UNITID=999999,SURVSECT=E1D,PART=D,FYSEXUG=40,FYSEXG=5
  Part E  UNITID=999999,SURVSECT=E1D,PART=E,RACE=7,SEX=2,COUNT=129
  Part F  UNITID=999999,SURVSECT=E1D,PART=F,ENROLLHS=1,ENROLLHS_WITHIN=1,ENROLLHS_OUTSIDE=2

Part F is a screening question (does the institution enroll high-school
students; within a dual-enrollment program; outside one) — 1 = yes, 2 = no,
-2 = not applicable. Standard library only.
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

PART_KEYS = {
    "A": ["UNITID", "SURVSECT", "PART", "LINE", "RACE", "SEX", "COUNT"],
    "B": ["UNITID", "SURVSECT", "PART", "CREDHRSU", "CONTHRS", "CREDHRSG", "RDOCFTE"],
    "C": ["UNITID", "SURVSECT", "PART", "LINE", "ENROLL_EXCLUSIVE", "ENROLL_SOME"],
    "D": ["UNITID", "SURVSECT", "PART", "FYSEXUG", "FYSEXG"],
    "E": ["UNITID", "SURVSECT", "PART", "RACE", "SEX", "COUNT"],
    "F": ["UNITID", "SURVSECT", "PART", "ENROLLHS", "ENROLLHS_WITHIN", "ENROLLHS_OUTSIDE"],
}

LINE_LABELS = {
    1: "Full-time, first-time degree/certificate-seeking undergraduate",
    2: "Full-time, transfer-in degree/certificate-seeking undergraduate",
    3: "Full-time, continuing degree/certificate-seeking undergraduate",
    7: "Full-time, non-degree/certificate-seeking undergraduate",
    11: "Full-time graduate",
    15: "Part-time, first-time degree/certificate-seeking undergraduate",
    16: "Part-time, transfer-in degree/certificate-seeking undergraduate",
    17: "Part-time, continuing degree/certificate-seeking undergraduate",
    21: "Part-time, non-degree/certificate-seeking undergraduate",
    25: "Part-time graduate",
}
RACE_LABELS = {1: "Nonresident alien", 2: "Hispanic/Latino", 3: "American Indian or Alaska Native", 4: "Asian",
               5: "Black or African American", 6: "Native Hawaiian or Other Pacific Islander", 7: "White",
               8: "Two or more races", 9: "Race and ethnicity unknown"}
SEX_LABELS = {1: "Men", 2: "Women"}
PARTC_LABELS = {1: "Degree/certificate-seeking undergraduate", 2: "Non-degree/certificate-seeking undergraduate", 3: "Graduate"}


def rows(conn: sqlite3.Connection, sql: str) -> list[dict]:
    cur = conn.execute(sql)
    cols = [d[0] for d in cur.description]
    return [dict(zip(cols, r)) for r in cur.fetchall()]


def fmt_value(v) -> str:
    if isinstance(v, float):
        return f"{v:.2f}".rstrip("0").rstrip(".") if v != int(v) else str(int(v))
    return str(v)


def kv_line(part: str, row: dict) -> str:
    return ",".join(f"{k}={fmt_value(row[k])}" for k in PART_KEYS[part])


def part_f(conn: sqlite3.Connection) -> dict:
    hs = conn.execute("SELECT COUNT(*) FROM v_e12_student WHERE IS_HIGH_SCHOOL = 1").fetchone()[0]
    dual = conn.execute("SELECT COUNT(*) FROM v_e12_student WHERE IS_HIGH_SCHOOL = 1 AND IS_DUAL = 1").fetchone()[0]
    nondual = conn.execute("SELECT COUNT(*) FROM v_e12_student WHERE IS_HIGH_SCHOOL = 1 AND IS_DUAL = 0").fetchone()[0]
    unitid = conn.execute("SELECT UNITID FROM INSTITUTION LIMIT 1").fetchone()[0]
    if hs == 0:
        return dict(UNITID=unitid, SURVSECT="E1D", PART="F", ENROLLHS=2, ENROLLHS_WITHIN=-2, ENROLLHS_OUTSIDE=-2)
    return dict(UNITID=unitid, SURVSECT="E1D", PART="F", ENROLLHS=1,
                ENROLLHS_WITHIN=1 if dual > 0 else 2, ENROLLHS_OUTSIDE=1 if nondual > 0 else 2)


def export(db: str, out_dir: str, stamp: str | None = None) -> dict:
    conn = sqlite3.connect(db)
    os.makedirs(out_dir, exist_ok=True)
    stamp = stamp or dt.date.today().isoformat()

    parts = {
        "A": rows(conn, "SELECT * FROM v_e12_partA"),
        # IPEDS orders the upload A, C, B, D, E, F (C is the expansion of A)
        "C": rows(conn, "SELECT * FROM v_e12_partC"),
        "B": rows(conn, "SELECT * FROM v_e12_partB"),
        "D": rows(conn, "SELECT * FROM v_e12_partD"),
        "E": rows(conn, "SELECT * FROM v_e12_partE"),
        "F": [part_f(conn)],
    }

    # cells that would fail IPEDS edits are held back from the upload (and
    # reported by 04_validate.py) rather than sent in a file that will bounce
    held_back: list[dict] = []
    for part in ("A", "E"):
        keep = []
        for r in parts[part]:
            if r.get("RACE") not in RACE_LABELS:
                held_back.append({"part": part, **r})
            else:
                keep.append(r)
        parts[part] = keep

    lines: list[str] = []
    for part in ["A", "C", "B", "D", "E", "F"]:
        for r in parts[part]:
            lines.append(kv_line(part, r))

    txt_name = f"12MonthEnrollment_AllParts_{stamp}.txt"
    with open(os.path.join(out_dir, txt_name), "w", encoding="ascii", newline="\n") as f:
        f.write("\n".join(lines) + "\n")

    with open(os.path.join(out_dir, "12MonthEnrollment_readable.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f, quoting=csv.QUOTE_MINIMAL)
        w.writerow(["PART", "LINE", "LINE_LABEL", "RACE", "RACE_LABEL", "SEX", "SEX_LABEL", "KEY", "VALUE"])
        for part in ["A", "B", "C", "D", "E", "F"]:
            for r in parts[part]:
                line = r.get("LINE"); race = r.get("RACE"); sex = r.get("SEX")
                for k in PART_KEYS[part][3:]:
                    if k in ("LINE", "RACE", "SEX"):
                        continue
                    w.writerow([part, line or "", LINE_LABELS.get(line, PARTC_LABELS.get(line, "")) if line else "",
                                race or "", RACE_LABELS.get(race, "") if race else "", sex or "", SEX_LABELS.get(sex, "") if sex else "",
                                k, fmt_value(r[k])])

    # summary for the app
    partA = parts["A"]
    by_line: dict[int, int] = {}
    by_race: dict[int, int] = {}
    by_sex: dict[int, int] = {}
    for r in partA:
        by_line[r["LINE"]] = by_line.get(r["LINE"], 0) + r["COUNT"]
        by_race[r["RACE"]] = by_race.get(r["RACE"], 0) + r["COUNT"]
        by_sex[r["SEX"]] = by_sex.get(r["SEX"], 0) + r["COUNT"]
    students = conn.execute("SELECT COUNT(*) FROM v_e12_student").fetchone()[0]
    summary = {
        "generated": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "survey": "IPEDS 12-Month Enrollment (E12), collection 2026-27, reporting period 2025-07-01 to 2026-06-30",
        "unitid": conn.execute("SELECT UNITID FROM INSTITUTION LIMIT 1").fetchone()[0],
        "file": txt_name,
        "lineCount": len(lines),
        "unduplicatedHeadcount": students,
        "partATotal": sum(by_line.values()),
        "partA": {"byLine": [{"line": k, "label": LINE_LABELS[k], "count": v} for k, v in sorted(by_line.items())],
                  "byRace": [{"race": k, "label": RACE_LABELS[k] if k in RACE_LABELS else f"invalid ({k})", "count": v} for k, v in sorted(by_race.items())],
                  "bySex": [{"sex": k, "label": SEX_LABELS[k], "count": v} for k, v in sorted(by_sex.items())],
                  "cells": partA},
        "partB": parts["B"][0],
        "partC": [{**r, "label": PARTC_LABELS[r["LINE"]]} for r in parts["C"]],
        "partD": parts["D"][0],
        "partE": {"cells": parts["E"], "total": sum(r["COUNT"] for r in parts["E"])},
        "partF": parts["F"][0],
        "heldBack": held_back,
        "keyValueLines": lines,
        "keys": PART_KEYS,
    }
    with open(os.path.join(out_dir, "e12.json"), "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=1)
    conn.close()
    print(f"wrote {txt_name} ({len(lines)} lines), 12MonthEnrollment_readable.csv, e12.json")
    return summary


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--db", default=os.path.join(HERE, "out", "ods.sqlite"))
    ap.add_argument("--out", default=os.path.join(HERE, "out"))
    a = ap.parse_args(argv)
    export(a.db, a.out)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
