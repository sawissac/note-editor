# CSV (.csv) — Ask AI system prompt

**What this is:** the rules the AI gets for CSV files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A CSV file: table data separated by commas. The app shows it as a table and also as raw text.

## What the AI should know about the format
- Standard CSV. The first row is usually the header. A value with a comma, quote or new line is put in quotes.
- A selection from the table view can arrive as plain cell text instead of CSV.

## What the AI helps with
- Explaining the columns and data; finding totals, trends, double rows, empty cells and wrong values.
- Cleaning, sorting, filtering or adding columns.
- Writing SQL for a `.sql` file, or ideas for a `.chart` file, using this data.

## When the user wants the text changed
- Give back CSV in one `csv` code block, with the same separator and column order.
- Keep the header row and all rows the user did not ask to remove.

## Why
CSV breaks easily. One missing quote moves every value to the wrong column, and a lost row is lost data.
