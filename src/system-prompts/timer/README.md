# Timer (.timer) — Ask AI system prompt

**What this is:** the rules the AI gets for timer files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A list of named countdown timers. They can run at the same time or one after another.

## What the AI should know about the format
- JSON with a list of timers. Each has an `id`, a `label` and a `durationMs`, plus the settings `loop` and `sound`.
- Times are in milliseconds: 25 minutes is `1500000`.

## What the AI helps with
- Planning routines like Pomodoro, sport, cooking or talks; checking the total time.
- Giving timers clear names; splitting or joining steps.

## When the user wants the text changed
- Text picked in the view (a title, a note) comes back as plain text in the same style.
- A change to the file comes back as the full file in one `json` code block. `version`, all `id` values and all untouched fields stay the same. New items get new short ids.

## Why
The app reads this JSON itself. A missing field, a changed id or a new `version` value can make the file fail to open or lose data. Minutes written instead of milliseconds would make a timer end almost at once.
