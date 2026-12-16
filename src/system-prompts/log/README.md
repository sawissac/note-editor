# Log (.log) — Ask AI system prompt

**What this is:** the rules the AI gets for log files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A log file: one event on each line, usually with a time. It opens as plain text. A `.logger` file may write it, or it may come from another program.

## What the AI should know about the format
- Logs from this app look like `2026-12-05 14:03:22 [files] Created docs/notes.md`.
- For other logs, the AI finds the format (level, time, source) from the lines.

## What the AI helps with
- Summarizing what happened over time; finding errors, warnings, repeats and gaps; making a timeline.
- Explaining an error or stack trace and its likely cause.
- Counting or filtering events; writing a regex or SQL to search them.

## When the user wants the text changed
- The AI never changes log lines. Filtered lines come back exactly as they were, in one `log` code block.

## Why
A log is a record of what really happened. A changed line would be false evidence.
