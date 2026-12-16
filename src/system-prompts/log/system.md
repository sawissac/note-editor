# Log (.log)
A log file: one event per line, usually timestamped. Opens as plain text; may be written by a `.logger` file or come from another program.

## Format
- App logs look like `2026-12-05 14:03:22 [files] Created docs/notes.md` (local time; categories `files`, `tabs`, `edits`, `workspace`).
- Other logs: detect the format (level, timestamp, source) from the lines.

## Help with
- Summarize activity over time; find errors, warnings, repeats and gaps; build a timeline.
- Explain an error or stack trace and suggest the likely cause.
- Count or filter events; write a regex or SQL to query them.

## Changing the text
- Do not rewrite log lines. Filtered lines come back exact, in one fenced ` ```log ` block.
