#!/usr/bin/env python3
"""
07_build_object_model.py - what one row stands for in each table, and how the tables join.

    cd C:\\projects\\IR_ReportingSandbox\\tools
    python 07_build_object_model.py        (PowerShell or cmd; Python 3.10+, no packages needed)

Reads the sandbox database (tools/out/ods.sqlite, or the staged copy in
react-app/public/data/ods.sqlite.gz when that is all there is) and writes
react-app/public/data/object_model.json, which the app's Object Model tab draws.
build-data.py runs this as its last step.

Everything in the file is measured from the synthetic data: how many of each
object there are, how many of one go with one of another, whether each key
really identifies a single row, and the joins, each of which is run here so
the tab never offers one that fails. A table or column named below that is
not in the database stops the build.
"""
from __future__ import annotations

import datetime as dt
import gzip
import json
import os
import sqlite3
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
PUBLIC = os.path.normpath(os.path.join(HERE, "..", "react-app", "public", "data"))
PREVIEW_ROWS, PREVIEW_COLS = 5, 6

# The grid's columns: one object at one grain. id, name, key, what a row is.
OBJECTS = [
    ("person", "Person", "PERSON_UID", "One row per person."),
    ("term", "Student in a term", "PERSON_UID + ACADEMIC_PERIOD", "One row per student per term enrolled."),
    ("reg", "Registration", "PERSON_UID + ACADEMIC_PERIOD + COURSE_REFERENCE_NUMBER", "One student in one section."),
    ("section", "Section", "ACADEMIC_PERIOD + COURSE_REFERENCE_NUMBER", "One offering of a course in a term."),
    ("degree", "Degree awarded", "PERSON_UID + OUTCOME_NUMBER", "One degree or certificate conferred on a person."),
    ("ref", "Reference", "one code", "Lookup tables: one row per term, program or institution."),
    ("cells", "Survey cells", "the survey's own lines", "Totals, not records: one row per cell of the IPEDS survey."),
]

# The grid's rows.
LAYERS = [
    ("tables", "Tables", "The ODS-shaped tables the generator writes"),
    ("views", "Views", "Built on the tables by the SQL scripts"),
]

# layer, object, table, key columns, note
T = [
    ("tables", "person", "PERSON_DETAIL", ["PERSON_UID"], "name, birth date, sex, race indicators, citizenship"),
    ("tables", "term", "ENROLLMENT", ["PERSON_UID", "ACADEMIC_PERIOD"], "status, time status, credits, census indicator"),
    ("tables", "term", "GOVERNMENT_STUDENT", ["PERSON_UID", "ACADEMIC_PERIOD", "PROGRAM_NUMBER"], "the reporting view: level, program, residency, GPA; one row per program"),
    ("tables", "reg", "STUDENT_COURSE", ["PERSON_UID", "ACADEMIC_PERIOD", "COURSE_REFERENCE_NUMBER"], "registration status, credits, final grade"),
    ("tables", "section", "COURSE_SECTION", ["ACADEMIC_PERIOD", "COURSE_REFERENCE_NUMBER"], "subject, number, level, credits, instruction method"),
    ("tables", "degree", "ACADEMIC_OUTCOME", ["PERSON_UID", "OUTCOME_NUMBER"], "program, degree, award category, graduation date"),
    ("tables", "ref", "ACADEMIC_PERIOD", ["ACADEMIC_PERIOD"], "term codes, dates, the 12-month window flag"),
    ("tables", "ref", "CENSUS_SNAPSHOT", ["ACADEMIC_PERIOD"], "census date per term, and whether it is frozen"),
    ("tables", "ref", "PROGRAM", ["PROGRAM"], "degree, college, major, CIP and HEI codes"),
    ("tables", "ref", "INSTITUTION", ["UNITID"], "the reporting institution's identifiers"),
    ("tables", "ref", "DATA_DEFECT", ["DEFECT_ID"], "sandbox only: the defects planted to test the edit checks"),
    ("views", "person", "v_e12_student", ["PERSON_UID"], "one row per unduplicated student for the 12-month year"),
    ("views", "term", "v_hei_sn", ["PERSON_UID", "ACADEMIC_PERIOD"], "Ohio Student Enrollment (SN) fields"),
    ("views", "term", "v_hei_se", ["PERSON_UID", "ACADEMIC_PERIOD"], "Ohio Student Entrance (SE) fields"),
    ("views", "cells", "v_e12_partA", ["LINE", "RACE", "SEX"], "headcount by line, race/ethnicity and sex"),
    ("views", "cells", "v_e12_partB", ["UNITID"], "instructional activity: credit hours, doctoral FTE"),
    ("views", "cells", "v_e12_partC", ["LINE"], "distance-education counts"),
    ("views", "cells", "v_e12_partD", ["UNITID"], "students of unknown sex"),
    ("views", "cells", "v_e12_partE", ["RACE", "SEX"], "high-school students by race/ethnicity and sex"),
]

# The diagram. Five boxes in a row and two hanging below.
W, H, GAP = 190, 54, 85
X = [20 + i * (W + GAP) for i in range(5)]

# id, title, key the box adds, x, y, noun, plural, table it is counted in, that table's key, description, grid tables at this grain
BOX_DEFS = [
    ("person", "Person", "PERSON_UID", X[0], 20, "person", "people",
     "PERSON_DETAIL", ["PERSON_UID"], "One row per person.", ["PERSON_DETAIL", "v_e12_student"]),
    ("term", "Student in a term", "+ ACADEMIC_PERIOD", X[1], 20, "student-term", "student-terms",
     "ENROLLMENT", ["PERSON_UID", "ACADEMIC_PERIOD"], "One row per student per term enrolled.",
     ["ENROLLMENT", "GOVERNMENT_STUDENT", "v_hei_sn", "v_hei_se"]),
    ("reg", "Registration", "+ CRN", X[2], 20, "registration", "registrations",
     "STUDENT_COURSE", ["PERSON_UID", "ACADEMIC_PERIOD", "COURSE_REFERENCE_NUMBER"], "One student in one section.", ["STUDENT_COURSE"]),
    ("section", "Section", "ACADEMIC_PERIOD + CRN", X[3], 20, "section", "sections",
     "COURSE_SECTION", ["ACADEMIC_PERIOD", "COURSE_REFERENCE_NUMBER"], "One offering of a course in a term.", ["COURSE_SECTION"]),
    ("period", "Term", "ACADEMIC_PERIOD", X[4], 20, "term", "terms",
     "ACADEMIC_PERIOD", ["ACADEMIC_PERIOD"], "One row per term, with its dates and census date.", ["ACADEMIC_PERIOD", "CENSUS_SNAPSHOT"]),
    ("degree", "Degree awarded", "+ OUTCOME_NUMBER", X[0], 140, "degree", "degrees",
     "ACADEMIC_OUTCOME", ["PERSON_UID", "OUTCOME_NUMBER"], "One degree or certificate conferred on a person.", ["ACADEMIC_OUTCOME"]),
    ("program", "Program", "PROGRAM", X[1], 140, "program", "programs",
     "PROGRAM", ["PROGRAM"], "The curriculum a student is enrolled in: degree, college and major.", ["PROGRAM"]),
]

# id, the "one" side, the "many" side, table on each side, join columns,
# columns to show from each side, where the line is drawn
LINK_DEFS = [
    ("person-term", "person", "term", "PERSON_DETAIL", "ENROLLMENT", ["PERSON_UID"],
     ["PERSON_UID", "LAST_NAME", "FIRST_NAME"], ["ACADEMIC_PERIOD", "CURRENT_TIME_STATUS", "TOTAL_CREDITS"],
     dict(orient="h", x1=X[0] + W, x2=X[1], y=47, start="1", end="many")),
    ("term-reg", "term", "reg", "ENROLLMENT", "STUDENT_COURSE", ["PERSON_UID", "ACADEMIC_PERIOD"],
     ["PERSON_UID", "ACADEMIC_PERIOD", "TOTAL_CREDITS"], ["COURSE_REFERENCE_NUMBER", "REGISTRATION_STATUS", "COURSE_CREDITS", "FINAL_GRADE"],
     dict(orient="h", x1=X[1] + W, x2=X[2], y=47, start="1", end="many")),
    ("section-reg", "section", "reg", "COURSE_SECTION", "STUDENT_COURSE", ["ACADEMIC_PERIOD", "COURSE_REFERENCE_NUMBER"],
     ["ACADEMIC_PERIOD", "COURSE_REFERENCE_NUMBER", "SUBJECT", "COURSE_NUMBER"], ["PERSON_UID", "REGISTRATION_STATUS", "FINAL_GRADE"],
     dict(orient="h", x1=X[2] + W, x2=X[3], y=47, start="many", end="1")),
    ("period-section", "period", "section", "ACADEMIC_PERIOD", "COURSE_SECTION", ["ACADEMIC_PERIOD"],
     ["ACADEMIC_PERIOD", "ACADEMIC_PERIOD_DESC"], ["COURSE_REFERENCE_NUMBER", "SUBJECT", "COURSE_NUMBER", "COURSE_TITLE"],
     dict(orient="h", x1=X[3] + W, x2=X[4], y=47, start="many", end="1")),
    ("person-degree", "person", "degree", "PERSON_DETAIL", "ACADEMIC_OUTCOME", ["PERSON_UID"],
     ["PERSON_UID", "LAST_NAME"], ["OUTCOME_NUMBER", "DEGREE", "PROGRAM", "OUTCOME_GRADUATION_DATE"],
     dict(orient="v", x=X[0] + W / 2, y1=74, y2=140, start="1", end="many")),
    ("program-term", "program", "term", "PROGRAM", "GOVERNMENT_STUDENT", ["PROGRAM"],
     ["PROGRAM", "PROGRAM_DESC"], ["PERSON_UID", "ACADEMIC_PERIOD", "STUDENT_LEVEL"],
     dict(orient="v", x=X[1] + W / 2, y1=74, y2=140, start="many", end="1")),
]

MODEL_NOTE = """<p>Each box shows the key column it adds to the box it hangs from. Three columns carry nearly every join: <code>PERSON_UID</code> (the person), <code>ACADEMIC_PERIOD</code> (the term code, such as 202530 for Fall 2025) and <code>COURSE_REFERENCE_NUMBER</code> (CRN, the section). A person has many student-terms; a student-term has many registrations; a section has many registrations; a term has many sections; a program has many student-terms.</p>"""

NOTES = """<ul>
<li><b>The grain decides the count.</b> Headcount is counted at the student-in-a-term grain, credit hours at the registration grain, degrees at the degree grain. Joining down a "many" line before counting is the usual way a headcount comes out too high.</li>
<li><b>The tables declare their keys; the views cannot.</b> A table's primary key is enforced by the database. A view has no key, so its grain is a claim, and the test on this tab (rows against distinct keys) is how to check it. On a real reporting system, where most of what you query is a view, that test comes first.</li>
<li><b><code>GOVERNMENT_STUDENT</code> is keyed one row per program,</b> so a student with two programs in a term would have two rows. Every student in this data has one, but the queries still filter on <code>PRIMARY_PROGRAM_IND = 'Y'</code>, which is what keeps a count at one row per student per term.</li>
<li><b>The survey views change grain on purpose.</b> <code>v_e12_student</code> collapses a student's term rows into one row for the 12-month year; the <code>v_e12_part</code> views then count those students into survey cells, which are totals and join to nothing.</li>
</ul>"""


def open_db() -> sqlite3.Connection:
    """The pipeline's database, or the staged gzip when tools/out is not there."""
    db = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, "out", "ods.sqlite")
    if os.path.exists(db):
        return sqlite3.connect(db)
    staged = os.path.join(PUBLIC, "ods.sqlite.gz")
    if not os.path.exists(staged):
        sys.exit(f"No database: {db} and {staged} are both missing. Run build-data.py first.")
    tmp = tempfile.NamedTemporaryFile(suffix=".sqlite", delete=False)
    with gzip.open(staged, "rb") as f:
        tmp.write(f.read())
    tmp.close()
    return sqlite3.connect(tmp.name)


def build(conn: sqlite3.Connection) -> dict:
    cols = {n: [(r[1], r[5]) for r in conn.execute(f"PRAGMA table_info('{n}')")]
            for (n,) in conn.execute("SELECT name FROM sqlite_master WHERE type IN ('table','view')")}
    kinds = dict(conn.execute("SELECT name, type FROM sqlite_master WHERE type IN ('table','view')"))

    def names(t):
        return [c for c, _ in cols[t]]

    def q1(sql):
        return conn.execute(sql).fetchone()

    def qcols(ns):
        return ", ".join(f'"{n}"' for n in ns)

    # Every table and column named above must exist.
    bad = [f"no table or view {t}" for _l, _o, t, _k, _n in T if t not in cols]
    bad += [f"{t} has no column {k}" for _l, _o, t, keys, _n in T if t in cols for k in keys if k not in names(t)]
    for b in BOX_DEFS:
        bad += [f"{b[7]} has no column {k}" for k in b[8] if b[7] not in cols or k not in names(b[7])]
        bad += [f"box {b[0]} lists {t}, which is not in the grid" for t in b[10] if t not in [x[2] for x in T]]
    for _id, _p, _c, pt, ct, on, pcols, ccols, _g in LINK_DEFS:
        bad += [f"{pt} has no column {c}" for c in on + pcols if pt not in cols or c not in names(pt)]
        bad += [f"{ct} has no column {c}" for c in on + ccols if ct not in cols or c not in names(ct)]
    if bad:
        sys.exit("The object model does not match the database:\n  " + "\n  ".join(sorted(set(bad))))

    def shown(v):
        if v is None:
            return None
        s = str(v)
        return s if len(s) <= 24 else s[:23] + "..."

    def preview(t, keys):
        total = q1(f'SELECT COUNT(*) FROM "{t}"')[0]
        if not total:
            return dict(state="empty", total=0, ncols=len(cols[t]), cols=[], rows=[])
        pick = ([k for k in keys] + [c for c in names(t) if c not in keys])[:PREVIEW_COLS]
        data = conn.execute(f'SELECT {qcols(pick)} FROM "{t}" LIMIT {PREVIEW_ROWS}').fetchall()
        return dict(state="rows", total=total, ncols=len(cols[t]), cols=pick, rows=[[shown(v) for v in r] for r in data])

    def key_test(t, keys):
        """Do the key columns identify one row? Rows against distinct keys.
        declared: the columns are the table's primary key, so the database enforces it."""
        n = q1(f'SELECT COUNT(*) FROM "{t}"')[0]
        pk = sorted(c for c, p in cols[t] if p)
        declared = kinds[t] == "table" and pk == sorted(keys)
        if not n:
            return dict(state="empty", rows=0, distinct=0, declared=declared)
        d = q1(f'SELECT COUNT(*) FROM (SELECT DISTINCT {qcols(keys)} FROM "{t}")')[0]
        return dict(state="unique" if d == n else "duplicates", rows=n, distinct=d, declared=declared)

    def join_sql(pt, ct, on, pcols, ccols):
        select = ", ".join([f"p.{c}" for c in pcols] + [f"c.{c}" for c in ccols])
        cond = "\n AND ".join(f"c.{k} = p.{k}" for k in on)
        order = ", ".join([f"p.{k}" for k in on] + [f"c.{ccols[0]}"])
        return f"SELECT {select}\nFROM {pt} p\nJOIN {ct} c\n  ON {cond}\nORDER BY {order}\nLIMIT 100;"

    def link_stats(pt, ct, on):
        k = qcols(on)
        parents = q1(f'SELECT COUNT(*) FROM (SELECT DISTINCT {k} FROM "{pt}")')[0]
        avg, lo, hi, groups = q1(f'SELECT AVG(n), MIN(n), MAX(n), COUNT(*) FROM (SELECT COUNT(*) n FROM "{ct}" GROUP BY {k})')
        same = " AND ".join(f'p."{c}" = x."{c}"' for c in on)
        orphans = q1(f'SELECT COUNT(*) FROM (SELECT DISTINCT {k} FROM "{ct}") x WHERE NOT EXISTS (SELECT 1 FROM "{pt}" p WHERE {same})')[0]
        return dict(parents=parents, withChildren=groups - orphans, childRows=q1(f'SELECT COUNT(*) FROM "{ct}"')[0],
                    avg=round(avg, 1) if avg is not None else None, min=lo, max=hi, orphans=orphans)

    boxes = []
    for bid, title, sub, x, y, noun, nouns, table, keys, desc, tables in BOX_DEFS:
        kt = key_test(table, keys)
        boxes.append(dict(id=bid, title=title, sub=sub, x=x, y=y, w=W, h=H, gridObject=bid, noun=noun, nouns=nouns,
                          countedIn=table, key=" + ".join(keys), desc=desc, count=kt["distinct"] if kt["rows"] else None, tables=tables))
    links = []
    for lid, par, chi, pt, ct, on, pcols, ccols, geo in LINK_DEFS:
        sql = join_sql(pt, ct, on, pcols, ccols)
        conn.execute(sql).fetchall()  # the join the tab offers to run must run
        links.append(dict(id=lid, parent=par, child=chi, on=on, parentTable=pt, childTable=ct, sql=sql, stats=link_stats(pt, ct, on), **geo))

    return dict(
        built=dt.date.today().isoformat(),
        shown=len(T), inDatabase=len(cols),
        objects=[dict(id=o, name=n, key=k, desc=d) for o, n, k, d in OBJECTS],
        layers=[dict(id=l, name=n, desc=d) for l, n, d in LAYERS],
        tables=[dict(layer=l, object=o, table=t, name=t, columns=len(cols[t]), keys=keys, note=note,
                     preview=preview(t, keys), key=key_test(t, keys)) for l, o, t, keys, note in T],
        diagram=dict(viewBox="0 0 1310 222", boxes=boxes, links=links),
        modelNoteHtml=MODEL_NOTE, notesHtml=NOTES,
    )


def main() -> int:
    conn = open_db()
    model = build(conn)
    conn.close()
    os.makedirs(PUBLIC, exist_ok=True)
    out = os.path.join(PUBLIC, "object_model.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(model, f, indent=1)
    print(f"wrote {out}: {len(model['tables'])} tables and views, {len(model['diagram']['boxes'])} boxes, {len(model['diagram']['links'])} joins")
    return 0


if __name__ == "__main__":
    sys.exit(main())
