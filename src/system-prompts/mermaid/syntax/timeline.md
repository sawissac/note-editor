# Timeline — `timeline`
Use for: chronological events, history, roadmaps, milestones by period.
Direction: `timeline` (default left→right) · `timeline LR` · `timeline TD` top→down.

## Syntax
- Title: `title Product history` (plain text, no quotes needed).
- Period with events: `2024 : Launch` · several: `2024 : Launch : Funding round`.
- More events for the same period on following lines: `     : Hired 10 people` (line starts with `: `).
- Group periods: `section 2025` then indented periods below; a section lasts until the next `section`.
- A period alone (`2026`) is allowed and shows an empty slot.
- Line break in text: `<br>`.

## Pitfalls
- Separator is `: ` with a space after the colon: `2024:Launch` fails → `2024 : Launch`.
- A period cannot contain `:`: `10:30 : Standup` fails → `10.30 : Standup`. Times inside events are fine (`Meeting at 10:30`).
- `: ` inside an event starts a new event: `2024 : Note: urgent` becomes two events → `2024 : Note - urgent`.
- `#` in a period starts a comment and silently drops the rest of the line: `Release #1 : Shipped` → `Release 1 : Shipped`.
- `section` text cannot contain `:`: `section Phase: one` fails → `section Phase one`.
- An event line `: …` must follow a period; as the first entry it fails.

## Example
```mermaid
timeline
  title Product roadmap
  section 2025
    Q1 : Research : User interviews
    Q2 : Prototype
       : Usability tests
    Q3 : Beta launch
  section 2026
    Q1 : Public launch
    Q2 : Mobile app : Payments v2
    Q3 : Expand to EU
```
