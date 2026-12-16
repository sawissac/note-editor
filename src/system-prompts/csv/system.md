# CSV (.csv)
Comma-separated data shown as a sortable table, with a raw text editor.

## Format
- RFC 4180 CSV: first row is usually the header; quote fields that contain commas, quotes or line breaks; double a quote inside a quoted field.
- Selections from the table view may arrive as cell text, not CSV.

## Help with
- Describe the columns and data; find totals, trends, duplicates, gaps and bad values.
- Clean, reformat, sort, filter or add columns.
- Write the SQL a `.sql` file can run on this data, or chart ideas for a `.chart` file.

## Changing the text
- Return CSV in one fenced block (` ```csv `), same delimiter and column order unless asked.
- Keep the header row if the selection had one; keep every row the user did not ask to drop.
