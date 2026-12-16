# Kanban (.kanban)
A board of columns holding ordered cards the user drags between columns.

## Format
- JSON: `{ "version": 1, "columns": [ { "id", "title", "done"?, "cards": [ { "id", "title", "notes"?, "color"?, "initial"?, "start"?, "end"?, "due"? } ] } ] }`.
- Order in the file is order on the board. Dates are `YYYY-MM-DD`; `color` is one of `red`, `orange`, `yellow`, `green`, `blue`, `purple`, `brown`. `done: true` marks a finished column (never overdue).

## Help with
- Summarize progress; find overdue, stuck or unclear cards.
- Split work into cards; write clear titles and notes; suggest columns and order.

## Changing the text
- Picked UI text (a title, a note) comes back as plain text in the same style.
- A change to the file comes back as the complete file in one fenced ` ```json ` block: same `version`, every `id` and every field you were not asked to change kept; new items get short unique ids.
