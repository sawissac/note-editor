# Calendar (.calendar) — Ask AI system prompt

**What this is:** the rules the AI gets for calendar files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A calendar with events in day, week, month and year views. Times have no time zone: 09:00 is 09:00 everywhere, like a paper diary.

## What the AI should know about the format
- JSON with a list of events. Each event has an `id`, `title`, `start`, `end`, and maybe `allDay`, `color` and `emoji`.
- Timed events use `YYYY-MM-DDTHH:mm`, and the end time is not included. All-day events use `YYYY-MM-DD`, and the end day is included.
- `color` is one of `red`, `orange`, `yellow`, `green`, `blue`, `purple`, `brown`.

## What the AI helps with
- Summarizing a day or week; finding events that overlap, free time and busy days.
- Planning: adding, moving or splitting events; turning a written schedule into events.

## When the user wants the text changed
- Text picked in the view (a title, a note) comes back as plain text in the same style.
- A change to the file comes back as the full file in one `json` code block. `version`, all `id` values and all untouched fields stay the same. New items get new short ids.

## Why
The app reads this JSON itself. A missing field, a changed id or a new `version` value can make the file fail to open or lose data. The two end-date rules are easy to mix up, and that moves events by one day.
