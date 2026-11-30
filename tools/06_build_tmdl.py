"""Write powerbi/model.tmdl: a TMDL script that builds the whole semantic model
(tables with typed Power Query sources, relationships, sort orders, measures,
the STEM Dean role). Paste it into Power BI Desktop's TMDL view and click Apply,
then Home > Refresh.

    cd C:\\projects\\IR_ReportingSandbox
    python tools\\06_build_tmdl.py
"""
import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "powerbi" / "data"
WIN_DATA = r"C:\projects\IR_ReportingSandbox\powerbi\data"

INT = {"StudentKey", "AcademicPeriod", "PriorYearPeriod", "NextFallPeriod", "TermSort", "InE12Window", "RaceKey",
       "RaceSort", "ClassificationSort", "AgeAtCensus", "AgeBandSort", "IsFTFTCohort", "MaxEnrollment",
       "HSGradYear", "IsGraded", "IsDFWBase", "IsDFW", "DefectID"}
DBL = {"TermCredits", "CensusFTE", "CumCreditsEarned", "CumGPACredits", "CumQualityPoints", "CumulativeGPA",
       "CreditHours", "QualityPoints"}
DATE = {"StartDate", "EndDate", "CensusDate", "GraduationDate"}
HIDDEN = {"StudentKey", "SectionKey", "PriorYearPeriod", "NextFallPeriod", "TermSort", "RaceSort",
          "ClassificationSort", "AgeBandSort", "IsFTFTCohort", "IsGraded", "IsDFWBase", "IsDFW"}
SORT = {("DimTerm", "Term"): "TermSort", ("FactEnrollment", "Classification"): "ClassificationSort",
        ("FactEnrollment", "AgeBand"): "AgeBandSort", ("DimRaceEthnicity", "RaceEthnicity"): "RaceSort"}
TABLES = ["DimTerm", "DimProgram", "DimRaceEthnicity", "DimStudent", "DimCourseSection",
          "FactEnrollment", "FactRegistration", "FactAward", "DataDefect"]
RELS = [("FactEnrollment", "AcademicPeriod", "DimTerm", "AcademicPeriod"),
        ("FactAward", "AcademicPeriod", "DimTerm", "AcademicPeriod"),
        ("DimCourseSection", "AcademicPeriod", "DimTerm", "AcademicPeriod"),
        ("FactRegistration", "SectionKey", "DimCourseSection", "SectionKey"),
        ("FactEnrollment", "Program", "DimProgram", "Program"),
        ("FactAward", "Program", "DimProgram", "Program"),
        ("FactEnrollment", "RaceKey", "DimRaceEthnicity", "RaceKey"),
        ("FactEnrollment", "StudentKey", "DimStudent", "StudentKey"),
        ("FactRegistration", "StudentKey", "DimStudent", "StudentKey"),
        ("FactAward", "StudentKey", "DimStudent", "StudentKey")]

PCT, INTF, DEC1, DEC2 = "0.0%", "#,0", "#,0.0", "0.00"
MEASURES = [  # name, folder, format, expression lines
    ("Headcount", "Enrollment", INTF, ["DISTINCTCOUNT ( FactEnrollment[StudentKey] )"]),
    ("Student-Terms", "Enrollment", INTF, ["COUNTROWS ( FactEnrollment )"]),
    ("FTE", "Enrollment", DEC1, ["SUM ( FactEnrollment[CensusFTE] )"]),
    ("Credit Hours", "Enrollment", INTF, ["SUM ( FactEnrollment[TermCredits] )"]),
    ("Full-time Headcount", "Enrollment", INTF,
     ['CALCULATE ( [Headcount], FactEnrollment[TimeStatus] = "Full-time" )']),
    ("Full-time %", "Enrollment", PCT, ["DIVIDE ( [Full-time Headcount], [Headcount] )"]),
    ("Share of Headcount", "Enrollment", PCT,
     ["DIVIDE (", "    [Headcount],", "    CALCULATE (", "        [Headcount],",
      "        ALLSELECTED ( DimProgram ),", "        ALLSELECTED ( DimRaceEthnicity ),",
      "        ALLSELECTED ( DimStudent )", "    )", ")"]),
    ("Headcount (Suppressed)", "Enrollment", INTF,
     ["VAR n = [Headcount]", "RETURN IF ( n >= 10, n )"]),
    ("Headcount PY", "Trend", INTF,
     ["VAR PriorPeriod = SELECTEDVALUE ( DimTerm[PriorYearPeriod] )", "RETURN", "    IF (",
      "        NOT ISBLANK ( PriorPeriod ),", "        CALCULATE (", "            [Headcount],",
      "            REMOVEFILTERS ( DimTerm ),", "            DimTerm[AcademicPeriod] = PriorPeriod",
      "        )", "    )"]),
    ("Headcount YoY Change", "Trend", "+#,0;-#,0;0",
     ["VAR PY = [Headcount PY]", "RETURN IF ( NOT ISBLANK ( PY ), [Headcount] - PY )"]),
    ("Headcount YoY %", "Trend", "+0.0%;-0.0%;0.0%", ["DIVIDE ( [Headcount YoY Change], [Headcount PY] )"]),
    ("FTFT Cohort", "Retention", INTF,
     ["CALCULATE (", "    [Headcount],", "    FactEnrollment[IsFTFTCohort] = 1,",
      '    DimTerm[TermType] = "Fall"', ")"]),
    ("Retained Next Fall", "Retention", INTF,
     ["VAR NextFall = SELECTEDVALUE ( DimTerm[NextFallPeriod] )", "VAR Cohort =",
      "    CALCULATETABLE (", "        VALUES ( FactEnrollment[StudentKey] ),",
      "        FactEnrollment[IsFTFTCohort] = 1,", '        DimTerm[TermType] = "Fall"', "    )",
      "RETURN", "    IF (", "        NOT ISBLANK ( NextFall ),", "        CALCULATE (",
      "            DISTINCTCOUNT ( FactEnrollment[StudentKey] ),", "            REMOVEFILTERS ( FactEnrollment ),",
      "            REMOVEFILTERS ( DimTerm ),", "            REMOVEFILTERS ( DimProgram ),",
      "            REMOVEFILTERS ( DimRaceEthnicity ),", "            DimTerm[AcademicPeriod] = NextFall,",
      "            Cohort", "        )", "    )"]),
    ("Retention Rate", "Retention", PCT, ["DIVIDE ( [Retained Next Fall], [FTFT Cohort] )"]),
    ("Registrations", "Courses", INTF,
     ["CALCULATE (", "    COUNTROWS ( FactRegistration ),",
      '    FactRegistration[RegistrationStatus] = "Registered"', ")"]),
    ("Graded Registrations", "Courses", INTF,
     ["CALCULATE ( COUNTROWS ( FactRegistration ), FactRegistration[IsGraded] = 1 )"]),
    ("Term GPA", "Courses", DEC2,
     ["DIVIDE (", "    CALCULATE ( SUM ( FactRegistration[QualityPoints] ), FactRegistration[IsGraded] = 1 ),",
      "    CALCULATE ( SUM ( FactRegistration[CreditHours] ), FactRegistration[IsGraded] = 1 )", ")"]),
    ("DFW Rate", "Courses", PCT,
     ["VAR GradedTerms =", "    FILTER (", "        VALUES ( DimTerm[AcademicPeriod] ),",
      "        CALCULATE ( COUNTROWS ( FactRegistration ), FactRegistration[IsGraded] = 1 ) > 0", "    )",
      "RETURN", "    IF (", "        [Graded Registrations] > 0,", "        DIVIDE (",
      "            CALCULATE ( COUNTROWS ( FactRegistration ), FactRegistration[IsDFW] = 1, GradedTerms ),",
      "            CALCULATE ( COUNTROWS ( FactRegistration ), FactRegistration[IsDFWBase] = 1, GradedTerms )",
      "        )", "    )"]),
    ("Seats Offered", "Courses", INTF, ["SUM ( DimCourseSection[MaxEnrollment] )"]),
    ("Fill Rate", "Courses", PCT, ["DIVIDE ( [Registrations], [Seats Offered] )"]),
    ("Awards", "Awards", INTF, ["COUNTROWS ( FactAward )"]),
    ("Invalid Race Records", "Data Quality", INTF,
     ["CALCULATE ( [Student-Terms], DimRaceEthnicity[RaceKey] = 0 )"]),
    ("Planted Defects", "Data Quality", INTF, ["COUNTROWS ( DataDefect )"]),
    ("Page Title", "Labels", None,
     ['"Census Enrollment — " & SELECTEDVALUE ( DimTerm[Term], "All terms (unduplicated)" )']),
]

T = "\t"


def q(name: str) -> str:
    return name if name.replace("_", "").isalnum() else f"'{name}'"


def mtype(c: str) -> str:
    return "Int64.Type" if c in INT else "type number" if c in DBL else "type date" if c in DATE else "type text"


def dtype(c: str) -> str:
    return "int64" if c in INT else "double" if c in DBL else "dateTime" if c in DATE else "string"


out = ["createOrReplace", ""]
for t in TABLES:
    cols = next(csv.reader(open(DATA / f"{t}.csv", encoding="utf-8")))
    out += [f"{T}table {t}", ""]
    for c in cols:
        out.append(f"{T*2}column {c}")
        out.append(f"{T*3}dataType: {dtype(c)}")
        if c in INT and c not in ("AgeAtCensus",) or c in ("AcademicPeriod",):
            out.append(f"{T*3}summarizeBy: none")
        elif c in DBL or c == "AgeAtCensus":
            out.append(f"{T*3}summarizeBy: sum" if c not in ("CumulativeGPA", "AgeAtCensus") else f"{T*3}summarizeBy: none")
        else:
            out.append(f"{T*3}summarizeBy: none")
        if c in DATE:
            out.append(f"{T*3}formatString: yyyy-mm-dd")
        if c in HIDDEN:
            out.append(f"{T*3}isHidden")
        if (t, c) in SORT:
            out.append(f"{T*3}sortByColumn: {SORT[(t, c)]}")
        out += [f"{T*3}sourceColumn: {c}", ""]
    types = ", ".join(f'{{"{c}", {mtype(c)}}}' for c in cols)
    out += [f"{T*2}partition {t} = m", f"{T*3}mode: import", f"{T*3}source =",
            f"{T*5}let",
            f'{T*6}Source = Csv.Document(File.Contents("{WIN_DATA}\\{t}.csv"), [Delimiter = ",", Encoding = 65001, QuoteStyle = QuoteStyle.Csv]),',
            f"{T*6}Promoted = Table.PromoteHeaders(Source, [PromoteAllScalars = true]),",
            f"{T*6}Typed = Table.TransformColumnTypes(Promoted, {{{types}}})",
            f"{T*5}in", f"{T*6}Typed", ""]

out += [f"{T}table _Measures", ""]
for name, folder, fmt, lines in MEASURES:
    if len(lines) == 1:
        out += [f"{T*2}measure {q(name)} = {lines[0]}"]
    else:  # multi-line DAX goes in a ``` block so its own indentation is kept verbatim
        out.append(f"{T*2}measure {q(name)} = ```")
        out += [f"{T*4}{ln}" for ln in lines]
        out.append(f"{T*4}```")
    if fmt:
        out.append(f"{T*3}formatString: {fmt}")
    out += [f"{T*3}displayFolder: {folder}", ""]
out += [f"{T*2}column Placeholder", f"{T*3}dataType: string", f"{T*3}isHidden", f"{T*3}summarizeBy: none",
        f"{T*3}sourceColumn: Placeholder", "",
        f"{T*2}partition _Measures = m", f"{T*3}mode: import", f"{T*3}source =",
        f"{T*5}let", f'{T*6}Source = #table(type table [Placeholder = text], {{}})', f"{T*5}in", f"{T*6}Source", ""]

for i, (ft, fc, tt, tc) in enumerate(RELS, 1):
    out += [f"{T}relationship rel_{ft}_{tt}_{fc}", f"{T*2}fromColumn: {ft}.{fc}", f"{T*2}toColumn: {tt}.{tc}", ""]

out += [f"{T}role 'STEM Dean'", f"{T*2}modelPermission: read", "",
        f'{T*2}tablePermission DimProgram = [College] = "ST"', ""]

(ROOT / "powerbi" / "model.tmdl").write_text("\n".join(out), encoding="utf-8")
print(len("\n".join(out)), "chars")
