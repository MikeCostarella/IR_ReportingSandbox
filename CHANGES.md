# Changes

## 2026-11-27 — initial build

- `tools/`: synthetic ODS generator (SQLite, stdlib only), IPEDS 12-Month
  Enrollment key-value exporter, HEI SN/SE exporters with pre-submission edits,
  20-rule validation, `build-data.py` orchestrator staging into
  `react-app/public/data/`.
- `tools/sql/`: ODS-shaped schema, derivations (IPEDS race rollup, GPA,
  distance ed), E12 Parts A–E as views, HEI SN/SE views.
- `react-app/`: Dashboard, IPEDS E12, HEI, Edit Checks, Data Dictionary and SQL
  views; fleet hamburger accordion menu, view tabs with `#/view/<id>` deep
  links, right-edge help pane, About dialog, CSV export, build stamp footer.
- `docs/specs.md`: what was verified about each format and where.
