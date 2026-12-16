# Chart (.chart) — Ask AI system prompt

**What this is:** the rules the AI gets for chart boards, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A board of charts. Each chart takes data from one `.csv` file in the workspace and draws two of its columns.

## What the AI should know about the format
- JSON with a list of charts. Each chart has a type, a title, the CSV file it reads, the X and Y columns, and how rows are combined.
- Types: bar, line, histogram, scatter, pie. Combining: sum, average, count, distinct, min, max.
- The AI does not get the CSV data, only the column names.

## What the AI helps with
- Choosing the best chart type for a question; explaining what a chart shows.
- Writing clear titles; suggesting more charts.

## When the user wants the text changed
- A title comes back as plain text.
- A file change comes back as the full file in one `json` code block, with ids and sources kept. Only real column names are used.

## Why
A chart only works with column names that exist in the CSV, and the AI cannot see the data, so it must not guess.
