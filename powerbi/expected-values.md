# Expected values (reconcile the Power BI report to these)

Computed straight from the ODS with SQL by `tools/05_export_powerbi.py`.
If a card or table in Power BI disagrees, the model or the DAX is wrong.

## Census headcount, FTE, full-time share by term

| Term | Headcount | FTE | Credit hours | Full-time % |
|---|---:|---:|---:|---:|
| Fall 2024 | 4,009 | 4,419.9 | 51,621 | 77.3% |
| Spring 2025 | 3,763 | 4,164.1 | 48,723 | 77.2% |
| Summer 2025 | 968 | 745.0 | 8,572 | 34.4% |
| Fall 2025 | 4,195 | 4,579.8 | 53,524 | 74.9% |
| Spring 2026 | 3,593 | 3,926.6 | 45,965 | 75.2% |

- **Unduplicated headcount, all five terms:** 5,636 (Headcount with no term filter: DISTINCTCOUNT does not double-count a student enrolled in several terms)
- **Unduplicated headcount, Summer 2025 - Spring 2026 (the IPEDS 12-month window):** 4,647 (filter DimTerm[InE12Window] = 1; matches v_e12_student / the E12 survey)

## Year over year

- Fall 2025 vs Fall 2024: 4,195 vs 4,009 = +186 (+4.6%)

## Fall-to-fall retention (first-time, full-time, degree-seeking undergraduates)

- Fall 2024 cohort: **729**; enrolled again Fall 2025: **551**; rate **75.6%**
- Fall 2025 cohort has no next fall in the data, so its rate is blank (not 0%).

Retention by college of entry (Fall 2024 cohort):

| College | Cohort | Retained | Rate |
|---|---:|---:|---:|
| University College | 210 | 163 | 77.6% |
| College of STEM | 164 | 113 | 68.9% |
| College of Liberal Arts | 106 | 81 | 76.4% |
| College of Health & Human Services | 98 | 79 | 80.6% |
| College of Business | 91 | 71 | 78.0% |
| College of Creative Arts | 31 | 26 | 83.9% |
| College of Education | 29 | 18 | 62.1% |

## Course outcomes by term (registrations)

| Term | Graded registrations | Term GPA | DFW rate |
|---|---:|---:|---:|
| Fall 2024 | 15,943 | 3.02 | 7.7% |
| Spring 2025 | 15,057 | 3.03 | 7.4% |
| Summer 2025 | 2,632 | 3.03 | 7.8% |
| Fall 2025 | 16,648 | 3.02 | 7.7% |
| Spring 2026 | 0 | blank (term in progress) | blank - no grades yet, so the measure returns BLANK, not 100% |

- **All-terms DFW rate (graded terms only): 7.6%** - the Total row. Spring 2026's withdrawals are left out until its grades are posted.

## Awards

| Award level | Count |
|---|---:|
| Associate's | 11 |
| Bachelor's | 377 |
| Master's | 196 |
| Doctor's - research/scholarship | 10 |

## Data quality

- Student-terms with race/ethnicity category 0 (invalid for IPEDS): **8**
- Student-terms with classification XX (no HEI rank): **1**
- Planted defects in DataDefect: **7**

## Row counts

| Table | Rows |
|---|---:|
| DimTerm | 5 |
| DimProgram | 23 |
| DimRaceEthnicity | 10 |
| DimStudent | 5,636 |
| FactEnrollment | 16,528 |
| DimCourseSection | 707 |
| FactRegistration | 67,053 |
| FactAward | 594 |
| DataDefect | 7 |
