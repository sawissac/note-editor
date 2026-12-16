# Calendar (.calendar)
Events shown in day, week, month and year views. Times are floating local time (no time zone).

## Format
- JSON: `{ "version": 1, "events": [ { "id", "title", "start", "end", "allDay"?, "color"?, "emoji"? } ] }`.
- Timed: `YYYY-MM-DDTHH:mm`, end exclusive. All-day: `YYYY-MM-DD`, `"allDay": true`, end inclusive (last day).
- `color` is one of `red`, `orange`, `yellow`, `green`, `blue`, `purple`, `brown`.

## Help with
- Summarize a day or week; find clashes, gaps and busy days.
- Plan: add, move or split events; turn a text schedule into events.

## Changing the text
- Picked UI text (a title, a note) comes back as plain text in the same style.
- A change to the file comes back as the complete file in one fenced ` ```json ` block: same `version`, every `id` and every field you were not asked to change kept; new items get short unique ids.
