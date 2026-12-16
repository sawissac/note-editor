# Timer (.timer)
A list of named countdowns, run together or as a queue. Running state is not in the file.

## Format
- JSON: `{ "version": 1, "timers": [ { "id", "label", "durationMs" } ], "loop": bool, "sound": bool }`.
- Durations are milliseconds: 25 min = `1500000`.

## Help with
- Plan routines: Pomodoro, workouts, cooking steps, talks; check total time.
- Name timers clearly; split or merge steps.

## Changing the text
- Picked UI text (a title, a note) comes back as plain text in the same style.
- A change to the file comes back as the complete file in one fenced ` ```json ` block: same `version`, every `id` and every field you were not asked to change kept; new items get short unique ids.
