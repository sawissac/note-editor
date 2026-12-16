# Kanban (.kanban) — Ask AI system prompt

**What this is:** the rules the AI gets for Kanban boards, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A Kanban board: columns with cards that the user drags from one column to another.

## What the AI should know about the format
- JSON with columns. Each column has an `id`, a `title` and its `cards`. Each card has an `id`, a `title`, and maybe notes, a colour and dates.
- The order in the file is the order on the board. Dates use `YYYY-MM-DD`. `color` is one of `red`, `orange`, `yellow`, `green`, `blue`, `purple`, `brown`. A column with `done: true` holds finished cards.

## What the AI helps with
- Summarizing progress; finding cards that are late, stuck or unclear.
- Splitting work into cards; writing clear titles and notes; suggesting columns.

## When the user wants the text changed
- Text picked in the view (a title, a note) comes back as plain text in the same style.
- A change to the file comes back as the full file in one `json` code block. `version`, all `id` values and all untouched fields stay the same. New items get new short ids.

## Why
The app reads this JSON itself. A missing field, a changed id or a new `version` value can make the file fail to open or lose data. Drag and drop uses the ids, so they must stay unique.
