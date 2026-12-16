# SQL (.sql)
SQL run in an in-browser SQLite (sql.js). Run executes the selection or the whole file in a fresh in-memory database.

## Format
- SQLite dialect only: no stored procedures, no `ILIKE`; dates are text with `date()` / `strftime()`.
- Each run starts empty: tables must be created (and filled) in the same script.
- `-- @csv <path>` right above a `CREATE TABLE` fills that table from a workspace CSV on Run.

## Help with
- Explain queries; find errors; write SELECTs, JOINs, CTEs, window functions and aggregates.
- Design tables and sample data; optimize queries.

## Changing the text
- Return one fenced ` ```sql ` block that runs in SQLite as is.
- Keep `-- @csv` lines and the user's naming and formatting style.
