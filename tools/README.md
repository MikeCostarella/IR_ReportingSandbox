# tools/

Python 3.10+, standard library only (sqlite3, csv, json, random).

```powershell
cd C:\projects\IR_ReportingSandbox\tools; python build-data.py
```

runs, in order:

| Script | Writes |
|---|---|
| `01_generate_ods.py` | `out/ods.sqlite` — the synthetic ODS (schema from `sql/001_schema.sql`, derivations `sql/010_derive.sql`, views `sql/020_*.sql`, `sql/030_*.sql`) |
| `02_export_ipeds_e12.py` | `out/12MonthEnrollment_AllParts_<date>.txt`, `12MonthEnrollment_readable.csv`, `e12.json` |
| `03_export_hei.py` | `out/MVSU_SN_2025AU.txt`, `MVSU_SE_2025AU.csv`, `MVSU_SN_2025AU_rejects.csv`, `hei.json` |
| `04_validate.py` | `out/validation.json` |
| `build-data.py` itself | `dashboard.json`, `dictionary.json`, `sql.json`, then copies the served files into `../react-app/public/data/` and writes `manifest.json` |

Each script can be run on its own with `--db` / `--out` (and `--year` / `--term`
for the HEI scripts). The database is deterministic for a seed
(`01_generate_ods.py --seed 20261201 --students 4200`).

Seven defects are planted on purpose (`DATA_DEFECT` table) so the validation
step has real catches: two invalid race categories, one College Credit Plus
student not classified high school, two GPA quality-point/hour mismatches, one invalid
rank code, one over-long student identifier.
