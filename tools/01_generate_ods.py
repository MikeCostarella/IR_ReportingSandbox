#!/usr/bin/env python3
"""
01_generate_ods.py — build the synthetic ODS-shaped SQLite database.

    python 01_generate_ods.py [--out out/ods.sqlite] [--students 4200] [--seed 20261201]

Creates the schema from sql/001_schema.sql, generates a fictional
institution ("Mahoning Valley State University", IPEDS unit id 999999)
with five academic periods, ~4,200 students, their registrations, GPA
history and awards, then runs sql/010_derive.sql and installs the IPEDS
and HEI views. Deterministic for a given seed. Standard library only.

A handful of deliberate data defects are planted (see DEFECTS below) so the
validation step has something real to catch; they are listed in the
`DATA_DEFECT` table so the sandbox can show which ones it found.
"""
from __future__ import annotations

import argparse
import datetime as dt
import os
import random
import sqlite3
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SQL_DIR = os.path.join(HERE, "sql")

# ----------------------------------------------------------------------------
# Reference data
# ----------------------------------------------------------------------------
INSTITUTION = dict(
    UNITID=999999, HEI_INSTITUTION="MVSU", HEI_CAMPUS="MVSU",
    NAME="Mahoning Valley State University (fictional)", CITY="Youngstown", STATE_PROVINCE="OH",
)

# Banner-style term codes: YYYY + 10 Spring / 20 Summer / 30 Fall
TERMS = [
    # code      desc            acad_yr hei_yr hei_term start         end           in_e12
    ("202430", "Fall 2024",     "2425", 2024, "AU", "2024-08-26", "2024-12-13", 0),
    ("202510", "Spring 2025",   "2425", 2025, "SP", "2025-01-13", "2025-05-09", 0),
    ("202520", "Summer 2025",   "2526", 2025, "SM", "2025-06-02", "2025-08-01", 1),
    ("202530", "Fall 2025",     "2526", 2025, "AU", "2025-08-25", "2025-12-12", 1),
    ("202610", "Spring 2026",   "2526", 2026, "SP", "2026-01-12", "2026-05-08", 1),
]
CENSUS = {  # 14th-day census; HEI capture is 30 days after term end for GPA fields
    "202430": ("2024-09-09", "Y"), "202510": ("2025-01-27", "Y"), "202520": ("2025-06-09", "Y"),
    "202530": ("2025-09-08", "Y"), "202610": ("2026-01-26", "N"),  # spring not yet frozen
}

# PROGRAM, desc, level, degree, college, college_desc, dept, major, major_desc, CIP, degree_seeking
PROGRAMS = [
    ("BS-CSIS",   "BS Computer Science & Info Systems", "UG", "BS",  "ST", "College of STEM",            "CSIS", "CSIS", "Computer Science & Information Systems", "11.0101", "Y"),
    ("BS-MECH",   "BS Mechanical Engineering",          "UG", "BS",  "ST", "College of STEM",            "MECH", "MECH", "Mechanical Engineering",                 "14.1901", "Y"),
    ("BS-BIOL",   "BS Biology",                         "UG", "BS",  "ST", "College of STEM",            "BIOL", "BIOL", "Biology",                                "26.0101", "Y"),
    ("BS-MATH",   "BS Mathematics",                     "UG", "BS",  "ST", "College of STEM",            "MATH", "MATH", "Mathematics",                            "27.0101", "Y"),
    ("BSBA-ACCT", "BSBA Accounting",                    "UG", "BSBA","BU", "College of Business",        "ACFN", "ACCT", "Accounting",                             "52.0301", "Y"),
    ("BSBA-MGMT", "BSBA Management",                    "UG", "BSBA","BU", "College of Business",        "MGMT", "MGMT", "Business Administration & Management",   "52.0201", "Y"),
    ("BSN-NURS",  "BSN Nursing",                        "UG", "BSN", "HH", "College of Health & Human Services", "NURS", "NURS", "Registered Nursing",            "51.3801", "Y"),
    ("AAS-RESP",  "AAS Respiratory Care",               "UG", "AAS", "HH", "College of Health & Human Services", "HPRO", "RESP", "Respiratory Care Therapy",      "51.0908", "Y"),
    ("BA-PSYC",   "BA Psychology",                      "UG", "BA",  "LA", "College of Liberal Arts",    "PSYC", "PSYC", "Psychology",                             "42.0101", "Y"),
    ("BA-HIST",   "BA History",                         "UG", "BA",  "LA", "College of Liberal Arts",    "HIST", "HIST", "History",                                "54.0101", "Y"),
    ("BS-CRIM",   "BS Criminal Justice",                "UG", "BS",  "LA", "College of Liberal Arts",    "CRJS", "CRIM", "Criminal Justice/Safety Studies",        "43.0104", "Y"),
    ("BFA-ART",   "BFA Studio Art",                     "UG", "BFA", "CA", "College of Creative Arts",   "ART",  "ART",  "Art/Art Studies",                        "50.0701", "Y"),
    ("BSED-ECE",  "BSEd Early Childhood Education",     "UG", "BSED","ED", "College of Education",       "TELS", "ECE",  "Early Childhood Education",              "13.1210", "Y"),
    ("UND-UND",   "Undeclared (degree-seeking)",        "UG", "UND", "UC", "University College",         "UCOL", "UND",  "Undeclared",                             "24.0102", "Y"),
    ("ND-UG",     "Non-degree undergraduate",           "UG", "ND",  "UC", "University College",         "UCOL", "NDUG", "Non-degree",                             "24.0102", "N"),
    ("HS-CCP",    "College Credit Plus (high school)",  "UG", "ND",  "UC", "University College",         "UCOL", "CCP",  "College Credit Plus",                    "24.0102", "N"),
    ("MS-CSIS",   "MS Computing & Information Systems", "GR", "MS",  "ST", "College of STEM",            "CSIS", "CSIS", "Computer Science & Information Systems", "11.0101", "Y"),
    ("MS-MATE",   "MS Materials Science",               "GR", "MS",  "ST", "College of STEM",            "MATE", "MATE", "Materials Science",                      "40.1001", "Y"),
    ("PHD-MATE",  "PhD Materials Science & Engineering","GR", "PHD", "ST", "College of STEM",            "MATE", "MATE", "Materials Engineering",                  "14.1801", "Y"),
    ("MBA",       "Master of Business Administration",  "GR", "MBA", "BU", "College of Business",        "MGMT", "MBA",  "Business Administration & Management",   "52.0201", "Y"),
    ("MSN-NURS",  "MSN Nursing",                        "GR", "MSN", "HH", "College of Health & Human Services", "NURS", "NURS", "Nursing Practice",              "51.3808", "Y"),
    ("MSED",      "MSEd Curriculum & Instruction",      "GR", "MSED","ED", "College of Education",       "TELS", "CI",   "Curriculum and Instruction",             "13.0301", "Y"),
    ("ND-GR",     "Non-degree graduate",                "GR", "ND",  "UC", "University College",         "UCOL", "NDGR", "Non-degree",                             "24.0102", "N"),
]
# relative enrollment weights for degree-seeking programs
UG_WEIGHTS = {"BS-CSIS": 9, "BS-MECH": 6, "BS-BIOL": 6, "BS-MATH": 2, "BSBA-ACCT": 5, "BSBA-MGMT": 8,
              "BSN-NURS": 10, "AAS-RESP": 2, "BA-PSYC": 7, "BA-HIST": 2, "BS-CRIM": 5, "BFA-ART": 3,
              "BSED-ECE": 5, "UND-UND": 8}
GR_WEIGHTS = {"MS-CSIS": 8, "MS-MATE": 2, "PHD-MATE": 2, "MBA": 9, "MSN-NURS": 5, "MSED": 6}

# subject -> (course numbers by level)
SUBJECT_COURSES = {
    "CSIS": ["1510", "1520", "2610", "2620", "3700", "3710", "4810", "5810", "6900", "6910"],
    "MECH": ["1500", "2601", "3701", "3702", "4805"],
    "BIOL": ["1505", "1506", "2601", "3702", "4800"],
    "MATH": ["1510", "1570", "2670", "3705", "5810"],
    "ACCT": ["2602", "2603", "3701", "4802"],
    "MGMT": ["1500", "3725", "3730", "4850", "6900", "6920", "6950"],
    "NURS": ["1500", "2600", "3700", "3710", "4800", "6900", "6950"],
    "RESP": ["1500", "2600", "2610"],
    "PSYC": ["1560", "2617", "3700", "4801"],
    "HIST": ["1500", "2605", "3710"],
    "CRJS": ["1500", "2601", "3702", "4805"],
    "ART":  ["1501", "2601", "3701"],
    "TELS": ["1500", "2603", "3706", "4801", "6900", "6940"],
    "ENGL": ["1550", "1551", "2601"],
    "COMM": ["1545"],
    "PHIL": ["2619"],
    "MATE": ["6900", "6910", "8900", "8990"],
}
GENED = ["ENGL", "COMM", "PHIL", "MATH", "HIST", "PSYC"]

OHIO_COUNTIES = [("Mahoning", 30), ("Trumbull", 20), ("Columbiana", 8), ("Cuyahoga", 7), ("Summit", 6),
                 ("Stark", 6), ("Portage", 4), ("Ashtabula", 3), ("Lake", 2), ("Franklin", 2), ("Medina", 2),
                 ("Geauga", 1), ("Jefferson", 1), ("Carroll", 1)]
OUT_OF_STATE = [("PA", "Mercer"), ("PA", "Lawrence"), ("PA", "Allegheny"), ("WV", "Hancock"), ("NY", "Erie"),
                ("MI", "Wayne"), ("IN", "Allen"), ("FL", "Orange")]
NATIONS_NR = ["IN", "CN", "NG", "SA", "VN", "NP", "GH", "BR", "KR", "IR"]
ZIP_BY_COUNTY = {"Mahoning": ["44501", "44502", "44503", "44504", "44505", "44506", "44507", "44509", "44511", "44512", "44514", "44515", "44406", "44405"],
                 "Trumbull": ["44420", "44446", "44481", "44483", "44484", "44485", "44410", "44425", "44430", "44473"],
                 "Columbiana": ["44432", "44408", "44460", "43920"], "Cuyahoga": ["44102", "44118", "44130"],
                 "Summit": ["44301", "44313", "44224"], "Stark": ["44702", "44718", "44646"], "Portage": ["44240", "44266"],
                 "Ashtabula": ["44004", "44030"], "Lake": ["44060", "44094"], "Franklin": ["43215", "43017"],
                 "Medina": ["44256"], "Geauga": ["44024"], "Jefferson": ["43952"], "Carroll": ["44615"]}

FIRST_M = ["James", "Michael", "Robert", "David", "William", "Joseph", "Anthony", "Daniel", "Matthew", "Andrew",
           "Nicholas", "Ryan", "Tyler", "Brandon", "Jacob", "Ethan", "Noah", "Logan", "Mason", "Lucas", "Aiden",
           "Carlos", "Luis", "Jose", "Marcus", "Darius", "Jamal", "Wei", "Raj", "Arjun", "Omar", "Kofi", "Sven"]
FIRST_F = ["Mary", "Jennifer", "Linda", "Elizabeth", "Susan", "Jessica", "Sarah", "Karen", "Emily", "Ashley",
           "Samantha", "Hannah", "Madison", "Olivia", "Emma", "Ava", "Sophia", "Isabella", "Mia", "Abigail",
           "Maria", "Ana", "Sofia", "Aaliyah", "Imani", "Keisha", "Mei", "Priya", "Fatima", "Amara", "Ingrid"]
LAST = ["Smith", "Johnson", "Williams", "Brown", "Jones", "Miller", "Davis", "Wilson", "Anderson", "Taylor",
        "Thomas", "Moore", "Martin", "Jackson", "Thompson", "White", "Harris", "Clark", "Lewis", "Walker",
        "Young", "Allen", "King", "Wright", "Scott", "Green", "Baker", "Adams", "Nelson", "Hill", "Campbell",
        "Mitchell", "Roberts", "Carter", "Phillips", "Evans", "Turner", "Parker", "Collins", "Edwards",
        "Costanzo", "Rossi", "Romano", "Esposito", "Ricci", "Novak", "Kowalski", "Nowak", "Horvath", "Szabo",
        "Garcia", "Rodriguez", "Martinez", "Hernandez", "Lopez", "Gonzalez", "Perez", "Sanchez", "Ramirez",
        "Nguyen", "Tran", "Patel", "Shah", "Kim", "Park", "Chen", "Wang", "Li", "Okafor", "Mensah", "Haddad"]

# ----------------------------------------------------------------------------
# Helpers
# ----------------------------------------------------------------------------
def wchoice(rng: random.Random, weighted: dict[str, int]) -> str:
    keys = list(weighted)
    return rng.choices(keys, weights=[weighted[k] for k in keys], k=1)[0]


def run_sql_file(conn: sqlite3.Connection, name: str) -> None:
    with open(os.path.join(SQL_DIR, name), encoding="utf-8") as f:
        conn.executescript(f.read())


# ----------------------------------------------------------------------------
# Generation
# ----------------------------------------------------------------------------
def generate(out_path: str, n_students: int, seed: int) -> None:
    rng = random.Random(seed)
    os.makedirs(os.path.dirname(out_path) or ".", exist_ok=True)
    if os.path.exists(out_path):
        os.remove(out_path)
    conn = sqlite3.connect(out_path)
    conn.execute("PRAGMA journal_mode = OFF")
    conn.execute("PRAGMA synchronous = OFF")
    run_sql_file(conn, "001_schema.sql")

    conn.execute("INSERT INTO INSTITUTION VALUES (:UNITID,:HEI_INSTITUTION,:HEI_CAMPUS,:NAME,:CITY,:STATE_PROVINCE)", INSTITUTION)
    conn.executemany("INSERT INTO ACADEMIC_PERIOD VALUES (?,?,?,?,?,?,?,?)", TERMS)
    for code, (cdate, frozen) in CENSUS.items():
        conn.execute("INSERT INTO CENSUS_SNAPSHOT VALUES (?,?,?,?,?)",
                     (code, cdate, frozen, (cdate + "T17:00:00") if frozen == "Y" else None, "ir_batch" if frozen == "Y" else None))
    for p in PROGRAMS:
        prog, desc, lvl, deg, col, coldesc, dept, major, majdesc, cip, ds = p
        conn.execute("INSERT INTO PROGRAM VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                     (prog, desc, lvl, deg, col, coldesc, dept, major, majdesc, cip, prog, cip.replace(".", ""), ds))
    prog_by_code = {p[0]: p for p in PROGRAMS}

    # --- course sections per term -------------------------------------------
    crn_seq = 10000
    sections: dict[str, list[tuple]] = {}  # term -> [(crn, subject, number, level, credits, method)]
    for term in TERMS:
        tcode = term[0]
        sections[tcode] = []
        for subj, nums in SUBJECT_COURSES.items():
            for num in nums:
                level = "GR" if num[0] in "5678" else "UG"
                n_sections = 1 if level == "GR" else (3 if subj in ("ENGL", "MATH", "PSYC", "CSIS", "NURS") else 2)
                if tcode == "202520":  # summer: thinner schedule
                    n_sections = max(1, n_sections // 2)
                for _ in range(n_sections):
                    crn_seq += 1
                    credits = 4.0 if (subj in ("BIOL", "MECH", "MATH") and level == "UG" and rng.random() < 0.5) else 3.0
                    if subj == "MATE" and num.startswith("89"):
                        credits = float(rng.choice([1, 3, 6]))  # dissertation hours
                    online_bias = 0.45 if (subj in ("MGMT", "NURS", "TELS") and level == "GR") else 0.18
                    if tcode == "202520":
                        online_bias += 0.25
                    r = rng.random()
                    method = "OL" if r < online_bias else ("HY" if r < online_bias + 0.10 else "TR")
                    campus = "MAIN"
                    title = f"{subj} {num}"
                    conn.execute("INSERT INTO COURSE_SECTION VALUES (?,?,?,?,?,?,?,?,?,?)",
                                 (tcode, str(crn_seq), subj, num, title, level, credits, method, campus, 40 if level == "UG" else 20))
                    sections[tcode].append((str(crn_seq), subj, num, level, credits, method))

    # --- persons ---------------------------------------------------------------
    person_uid = 100000
    student_rows = 0
    defects: list[tuple] = []

    def make_person(rng: random.Random, is_gr: bool, is_hs: bool) -> dict:
        nonlocal person_uid
        person_uid += 1
        gender = rng.choices(["M", "F", "N"], weights=[44, 55, 1])[0]
        first = rng.choice(FIRST_M if gender == "M" else FIRST_F if gender == "F" else FIRST_M + FIRST_F)
        last = rng.choice(LAST)
        # citizenship / residency
        nr_rate = 0.18 if is_gr else 0.02
        citizenship = "NR" if rng.random() < nr_rate else ("P" if rng.random() < 0.03 else "C")
        # race / ethnicity (NE Ohio-ish mix)
        hisp = "N"; ai = asian = black = nhpi = white = "N"
        r = rng.random()
        if citizenship == "NR":
            # international: mostly Asian / African; ethnicity still recorded
            asian = "Y" if rng.random() < 0.6 else "N"
            black = "Y" if asian == "N" and rng.random() < 0.6 else "N"
            white = "Y" if asian == "N" and black == "N" else "N"
        elif r < 0.07:
            hisp = "Y"; white = "Y" if rng.random() < 0.6 else "N"
        elif r < 0.20:
            black = "Y"
        elif r < 0.225:
            asian = "Y"
        elif r < 0.255:
            white = "Y"; black = "Y" if rng.random() < 0.6 else "N"; asian = "Y" if black == "N" else "N"
        elif r < 0.258:
            ai = "Y"
        elif r < 0.259:
            nhpi = "Y"
        elif r < 0.28:
            hisp = "U"  # declined to answer -> unknown
        else:
            white = "Y"
        race_count = sum(1 for x in (ai, asian, black, nhpi, white) if x == "Y")
        # geography
        if citizenship == "NR":
            state, county, nation = "", "", rng.choice(NATIONS_NR)
            zipc = ""
        elif rng.random() < 0.09:
            state, county = rng.choice(OUT_OF_STATE); nation = "US"; zipc = str(rng.randint(15000, 49999)).zfill(5)
        else:
            state, nation = "OH", "US"
            county = wchoice(rng, dict(OHIO_COUNTIES))
            zipc = rng.choice(ZIP_BY_COUNTY[county])
        # age
        if is_hs:
            age = rng.randint(15, 18)
        elif is_gr:
            age = int(min(60, max(22, rng.gauss(29, 6))))
        else:
            age = int(min(65, max(18, rng.gauss(21.5, 4.5))))
        bd = dt.date(2025, 9, 1) - dt.timedelta(days=age * 365 + rng.randint(0, 364))
        hs_grad = None if is_hs else (bd.year + 18)
        firstgen = rng.choices(["Y", "N", "U"], weights=[38, 52, 10])[0]
        return dict(PERSON_UID=person_uid, ID=f"M{person_uid:08d}", LAST_NAME=last, FIRST_NAME=first,
                    BIRTH_DATE=bd.isoformat(), GENDER=gender, HISP=hisp, AI=ai, ASIAN=asian, BLACK=black, NHPI=nhpi,
                    WHITE=white, RACE_COUNT=race_count, CITIZENSHIP=citizenship, NATION=nation, STATE=state,
                    COUNTY=county, ZIP=zipc, HS_GRAD=hs_grad, FIRSTGEN=firstgen)

    def insert_person(p: dict) -> None:
        conn.execute("INSERT INTO PERSON_DETAIL VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
                     (p["PERSON_UID"], p["ID"], p["LAST_NAME"], p["FIRST_NAME"], p["BIRTH_DATE"], p["GENDER"], p["HISP"],
                      p["AI"], p["ASIAN"], p["BLACK"], p["NHPI"], p["WHITE"], p["RACE_COUNT"], p["CITIZENSHIP"],
                      p["NATION"], p["STATE"], p["COUNTY"], p["ZIP"], p["HS_GRAD"], p["FIRSTGEN"]))

    # Student "careers": each student has a start term index, a number of terms,
    # a program, and an entry type. Build enough careers that fall 2025 lands
    # near n_students.
    careers: list[dict] = []
    target_fall = n_students
    # Mix for the fall-2025 headcount: 78% UG degree-seeking, 4% UG non-degree, 6% CCP, 12% graduate
    n_ug = int(target_fall * 0.78); n_nd = int(target_fall * 0.04); n_hs = int(target_fall * 0.06); n_gr = target_fall - n_ug - n_nd - n_hs

    def add_careers(n: int, kind: str) -> None:
        for _ in range(n):
            is_gr = kind == "GR"
            is_hs = kind == "HS"
            if kind == "UG":
                prog = wchoice(rng, UG_WEIGHTS)
            elif kind == "GR":
                prog = wchoice(rng, GR_WEIGHTS)
            elif kind == "ND":
                prog = "ND-UG" if rng.random() < 0.8 else "ND-GR"
                is_gr = prog == "ND-GR"
            else:
                prog = "HS-CCP"
            # start term: weight toward earlier starts for continuing students
            # Shape of a steady-state fall: ~70% were here in the prior fall, ~20%
            # are new in the fall, the rest arrived in a spring or summer. Length
            # (terms attended, summer skipped unless chosen) depends on the start.
            if kind in ("UG", "GR"):
                start = rng.choices([0, 1, 2, 3, 4], weights=[75, 4, 3, 15, 3])[0]
            else:
                start = rng.choices([0, 1, 2, 3, 4], weights=[45, 8, 7, 30, 10])[0]
            length = {
                0: rng.choices([1, 2, 3, 4, 5], weights=[12, 12, 10, 24, 42])[0],
                1: rng.choices([2, 3, 4], weights=[40, 40, 20])[0],
                2: rng.choices([1, 2, 3], weights=[50, 30, 20])[0],
                3: rng.choices([1, 2], weights=[14, 86])[0],
                4: 1,
            }[start]
            entry = "F"
            if kind == "UG":
                entry = "T" if rng.random() < 0.28 else "F"
            elif kind == "GR":
                entry = "F"  # graduate first-time at this level; IPEDS tracks first-time for UG only
            elif kind == "ND":
                entry = "N"
            else:
                entry = "H"
            # carry-in credits for transfers / continuing students who started before our window
            prior_earned = 0.0
            if entry == "T":
                prior_earned = float(rng.choice([15, 24, 30, 45, 60, 62]))
            elif kind == "UG" and prog != "UND-UND":
                # students who began before the window are continuing, not first-time
                cont_prob = 0.72 if start <= 1 else 0.08
                if rng.random() < cont_prob:
                    prior_earned = float(rng.choice([18, 27, 33, 42, 48, 57, 63, 72, 81, 90, 96, 105, 112]))
            elif kind == "GR":
                if rng.random() < (0.55 if start <= 1 else 0.2):
                    prior_earned = float(rng.choice([6, 9, 12, 18, 24, 30]))
            ft_prob = 0.82 if kind == "UG" else 0.55 if kind == "GR" else 0.0 if kind == "HS" else 0.15
            takes_summer = rng.random() < (0.35 if kind == "GR" else 0.22)
            base_gpa = min(4.0, max(0.0, rng.gauss(3.05 if kind != "GR" else 3.55, 0.55 if kind != "GR" else 0.3)))
            careers.append(dict(kind=kind, prog=prog, start=start, length=length, entry=entry, is_gr=is_gr, is_hs=is_hs,
                                prior_earned=prior_earned, ft_prob=ft_prob, takes_summer=takes_summer, base_gpa=base_gpa,
                                living="L" if (kind == "UG" and rng.random() < 0.22) else ("D" if rng.random() < 0.97 else "U")))

    # Scale so that fall 2025 (index 3) ends up close to the target. Empirically
    # ~55% of careers are active in index 3 with the start/length mix above.
    scale = 1.0 / 0.745
    add_careers(int(n_ug * scale), "UG"); add_careers(int(n_nd * scale), "ND")
    add_careers(int(n_hs * scale), "HS"); add_careers(int(n_gr * scale), "GR")

    gov_rows: list[tuple] = []
    enr_rows: list[tuple] = []
    sc_rows: list[tuple] = []
    outcome_rows: list[tuple] = []
    section_fill: dict[tuple, int] = {}

    def pick_courses(tcode: str, prog_code: str, level: str, want_credits: float, classification: str) -> list[tuple]:
        """Pick sections for one student-term; returns [(crn, credits, method, level)]."""
        p = prog_by_code[prog_code]
        dept_subj = p[6]
        major_subj = {"CSIS": "CSIS", "MECH": "MECH", "BIOL": "BIOL", "MATH": "MATH", "ACFN": "ACCT", "MGMT": "MGMT",
                      "NURS": "NURS", "HPRO": "RESP", "PSYC": "PSYC", "HIST": "HIST", "CRJS": "CRJS", "ART": "ART",
                      "TELS": "TELS", "UCOL": None, "MATE": "MATE"}[dept_subj]
        pool = sections[tcode]
        chosen: list[tuple] = []
        total = 0.0
        tries = 0
        while total < want_credits - 0.5 and tries < 40:
            tries += 1
            if level == "GR":
                cands = [s for s in pool if s[3] == "GR" and (s[1] == major_subj or rng.random() < 0.15)]
            else:
                # lower classifications lean on gen-ed; upper on the major
                major_share = {"HS": 0.0, "ND": 0.3, "FR": 0.35, "SO": 0.5, "JR": 0.75, "SR": 0.85}.get(classification, 0.5)
                if major_subj and rng.random() < major_share:
                    cands = [s for s in pool if s[3] == "UG" and s[1] == major_subj]
                else:
                    cands = [s for s in pool if s[3] == "UG" and s[1] in GENED]
            if not cands:
                cands = [s for s in pool if s[3] == level]
            s = rng.choice(cands)
            if any(c[0] == s[0] for c in chosen):
                continue
            chosen.append((s[0], s[4], s[5], s[3]))
            total += s[4]
        return chosen

    for c in careers:
        p = make_person(rng, c["is_gr"], c["is_hs"])
        insert_person(p)
        earned = c["prior_earned"]
        # transfer credit carries hours but not GPA; prior terms here carry both
        carries_gpa = c["entry"] != "T" and earned > 0
        gpa_hours = earned if carries_gpa else 0.0
        qpts = round(earned * c["base_gpa"], 2) if carries_gpa else 0.0
        idx = c["start"]
        terms_done = 0
        first_term = True
        active_terms: list[int] = []
        while terms_done < c["length"] and idx < len(TERMS):
            tcode = TERMS[idx][0]
            if tcode == "202520" and not c["takes_summer"] and not first_term:
                idx += 1
                continue
            active_terms.append(idx)
            level = "GR" if c["is_gr"] else "UG"
            prog = prog_by_code[c["prog"]]
            # classification from cumulative earned hours
            if c["is_hs"]:
                classification = "HS"
            elif prog[10] == "N" and not c["is_gr"]:
                classification = "ND"
            elif prog[10] == "N":
                classification = "ND"
            elif c["is_gr"]:
                classification = "DR" if prog[3] == "PHD" else "MA"
            else:
                classification = "FR" if earned < 30 else "SO" if earned < 60 else "JR" if earned < 90 else "SR"
            ft = rng.random() < c["ft_prob"]
            if tcode == "202520":
                ft = ft and rng.random() < 0.3
            if level == "GR":
                want = rng.choice([9, 9, 12]) if ft else rng.choice([3, 6, 6])
            elif c["is_hs"]:
                want = rng.choice([3, 3, 6])
            else:
                want = rng.choice([12, 13, 15, 15, 16, 18]) if ft else rng.choice([3, 6, 6, 9, 9, 11])
            courses = pick_courses(tcode, c["prog"], level, want, classification)
            term_credits = sum(x[1] for x in courses)
            if level == "GR":
                time_status = "FT" if term_credits >= 9 else "PT"
            else:
                time_status = "FT" if term_credits >= 12 else "PT"
            population = c["entry"] if first_term else "C"
            if first_term and c["entry"] == "F" and c["prior_earned"] > 0:
                population = "C"  # began before the window: continuing
            if c["is_hs"]:
                population = "H"
            elif prog[10] == "N":
                population = "N"
            # grades + GPA accumulation (spring 2026 is in progress: no grades yet)
            in_progress = tcode == "202610"
            for crn, credits, method, clevel in courses:
                status = "RE"
                if rng.random() < 0.04:
                    status = "RW"
                grade = None; qp = None
                if status == "RE" and not in_progress:
                    g = min(4.0, max(0.0, rng.gauss(c["base_gpa"], 0.7)))
                    letter = "A" if g >= 3.5 else "B" if g >= 2.5 else "C" if g >= 1.5 else "D" if g >= 0.7 else "F"
                    pts = {"A": 4.0, "B": 3.0, "C": 2.0, "D": 1.0, "F": 0.0}[letter]
                    grade = letter; qp = pts * credits
                    gpa_hours += credits; qpts += qp
                    if letter != "F":
                        earned += credits
                sc_rows.append((p["PERSON_UID"], tcode, crn, status, credits, grade, qp))
                section_fill[(tcode, crn)] = section_fill.get((tcode, crn), 0) + 1
            residency = "N" if p["CITIZENSHIP"] == "NR" else ("I" if p["STATE"] == "OH" else "O")
            adm_area = "HGH" if c["is_hs"] else ("GRD" if (c["is_gr"] and prog[10] == "Y") else "NDG" if c["is_gr"] else "UND")
            subsidy = "EL" if residency == "I" and prog[10] == "Y" else "IO"
            fte = round(term_credits / (12.0 if level == "UG" else 9.0), 3)
            gov_rows.append((p["PERSON_UID"], tcode, "1", "Y", level, classification, classification, population, c["entry"] if c["entry"] in ("F", "T", "N", "H") else "F",
                             time_status, c["prog"], prog[3], prog[4], prog[7], prog[9], None, None, residency, "MAIN",
                             term_credits, term_credits, round(earned, 2), round(gpa_hours, 2), round(qpts, 2), None, fte,
                             "Y", "N", "N", "Y" if c["is_hs"] else "N", c["living"], adm_area, subsidy))
            enr_rows.append((p["PERSON_UID"], tcode, "EL", "Y", time_status, term_credits, TERMS[idx][5], "Y"))
            student_rows += 1
            first_term = False
            terms_done += 1
            idx += 1
        # awards: seniors / master's students who finish inside the window
        if active_terms and not c["is_hs"] and prog_by_code[c["prog"]][10] == "Y":
            last_idx = active_terms[-1]
            finished = (not c["is_gr"] and earned >= 118 and rng.random() < 0.8) or (c["is_gr"] and terms_done >= 3 and rng.random() < 0.5)
            if finished and last_idx >= 1:
                tcode = TERMS[last_idx][0]
                award = {"BS": "05", "BA": "05", "BSBA": "05", "BSN": "05", "BFA": "05", "BSED": "05", "UND": "05",
                         "AAS": "03", "MS": "07", "MBA": "07", "MSN": "07", "MSED": "07", "PHD": "17"}[prog_by_code[c["prog"]][3]]
                outcome_rows.append((p["PERSON_UID"], 1, tcode, TERMS[last_idx][6], "AW", c["prog"], prog_by_code[c["prog"]][3],
                                     prog_by_code[c["prog"]][9], award))

    conn.executemany("INSERT INTO GOVERNMENT_STUDENT VALUES (" + ",".join("?" * 33) + ")", gov_rows)
    conn.executemany("INSERT INTO ENROLLMENT VALUES (?,?,?,?,?,?,?,?)", enr_rows)
    conn.executemany("INSERT INTO STUDENT_COURSE VALUES (?,?,?,?,?,?,?)", sc_rows)
    conn.executemany("INSERT INTO ACADEMIC_OUTCOME VALUES (?,?,?,?,?,?,?,?,?)", outcome_rows)

    # --- planted defects (so validation has real catches) ---------------------
    conn.execute("""CREATE TABLE DATA_DEFECT (
        DEFECT_ID INTEGER PRIMARY KEY, PERSON_UID INTEGER, ACADEMIC_PERIOD TEXT,
        KIND TEXT NOT NULL, DESCRIPTION TEXT NOT NULL, EXPECTED_CATCH TEXT NOT NULL)""")
    fall_uids = [r[0] for r in conn.execute(
        "SELECT PERSON_UID FROM GOVERNMENT_STUDENT WHERE ACADEMIC_PERIOD='202530' AND STUDENT_CLASSIFICATION<>'HS' ORDER BY PERSON_UID")]
    pick = rng.sample(fall_uids, 7)
    # 1-2: race category out of range (an upstream feed wrote 0)
    for uid in pick[0:2]:
        conn.execute("UPDATE GOVERNMENT_STUDENT SET PRIM_ETHNICITY_CATEGORY=0 WHERE PERSON_UID=?", (uid,))
        conn.execute("INSERT INTO DATA_DEFECT VALUES (NULL,?,?,?,?,?)", (uid, "202530", "ipeds-race",
                     "PRIM_ETHNICITY_CATEGORY = 0 (outside 1..9)", "IPEDS E12 edit: race/ethnicity category invalid"))
    # 3: College Credit Plus flag on a student not classified high school
    uid = pick[2]
    conn.execute("UPDATE GOVERNMENT_STUDENT SET CCP_IND='Y' WHERE PERSON_UID=? AND ACADEMIC_PERIOD='202530'", (uid,))
    conn.execute("INSERT INTO DATA_DEFECT VALUES (NULL,?,?,?,?,?)", (uid, "202530", "ipeds-dual",
                 "CCP_IND = Y while STUDENT_CLASSIFICATION is not HS", "IPEDS E12 Part F edit: College Credit Plus students must be high-school students"))
    # 4-5: quality points without GPA hours (HEI GPA edit)
    for uid in pick[3:5]:
        conn.execute("UPDATE GOVERNMENT_STUDENT SET TOTAL_GPA_CREDITS=0, TOTAL_QUALITY_POINTS=27.5, CUMULATIVE_GPA=NULL WHERE PERSON_UID=? AND ACADEMIC_PERIOD='202530'", (uid,))
        conn.execute("INSERT INTO DATA_DEFECT VALUES (NULL,?,?,?,?,?)", (uid, "202530", "hei-gpa",
                     "Cumulative GPA quality points > 0 with 0 GPA credit hours", "HEI SN edit: quality points / GPA hours inconsistent"))
    # 6: classification code not in the HEI rank table
    uid = pick[5]
    conn.execute("UPDATE GOVERNMENT_STUDENT SET STUDENT_CLASSIFICATION='XX' WHERE PERSON_UID=? AND ACADEMIC_PERIOD='202530'", (uid,))
    conn.execute("INSERT INTO DATA_DEFECT VALUES (NULL,?,?,?,?,?)", (uid, "202530", "hei-rank",
                 "STUDENT_CLASSIFICATION = XX (no HEI rank mapping)", "HEI SN edit: Student Rank not a valid code"))
    # 7: student identifier too long for the AN9 field
    uid = pick[6]
    conn.execute("UPDATE PERSON_DETAIL SET ID = ID || 'X' WHERE PERSON_UID=?", (uid,))
    conn.execute("INSERT INTO DATA_DEFECT VALUES (NULL,?,?,?,?,?)", (uid, "202530", "hei-width",
                 "Student identifier is 10 characters (field is 9)", "HEI SN edit: field width / record length"))

    # --- derivations + views ----------------------------------------------------
    run_sql_file(conn, "010_derive.sql")
    run_sql_file(conn, "020_ipeds_e12_views.sql")
    run_sql_file(conn, "030_hei_views.sql")
    conn.commit()

    n_persons = conn.execute("SELECT COUNT(*) FROM PERSON_DETAIL").fetchone()[0]
    fall = conn.execute("SELECT COUNT(*) FROM GOVERNMENT_STUDENT WHERE ACADEMIC_PERIOD='202530'").fetchone()[0]
    n_sc = conn.execute("SELECT COUNT(*) FROM STUDENT_COURSE").fetchone()[0]
    n_e12 = conn.execute("SELECT COUNT(*) FROM v_e12_student").fetchone()[0]
    print(f"wrote {out_path}")
    print(f"  persons {n_persons:,} | student-terms {student_rows:,} | fall 2025 headcount {fall:,} | registrations {n_sc:,}")
    print(f"  12-month unduplicated headcount {n_e12:,} | awards {len(outcome_rows):,} | planted defects 7")
    conn.close()


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", default=os.path.join(HERE, "out", "ods.sqlite"))
    ap.add_argument("--students", type=int, default=4200, help="approximate Fall 2025 headcount")
    ap.add_argument("--seed", type=int, default=20261201)
    a = ap.parse_args(argv)
    generate(a.out, a.students, a.seed)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
