# Gantt — `gantt`
Use for: project schedules, timelines with durations and dependencies.

## Syntax
- Header lines: `title Launch plan` · `dateFormat YYYY-MM-DD` (input dates) · `axisFormat %b %d` (strftime) · `excludes weekends` · `todayMarker off`.
- Groups: `section Design`.
- Task: `Name :tags, id, start, end` — every part after `:` is optional except the last:
  - `Name :2025-01-06, 5d` start + duration
  - `Name :wf, 2025-01-06, 2025-01-10` id + start + end date
  - `Name :wf, after res, 1w` id + dependency
  - `Name :3d` starts when the previous task ends
- Tags first, any of: `done`, `active`, `crit`, `milestone`, `vert`: `Build :crit, active, b1, after wf, 10d`.
- Durations: number + unit, `ms` `s` `m` `h` `d` `w` `M` `y`: `30m`, `12h`, `2w`.
- Dependencies: `after a` · `after a b` (latest end) · end with `until c` (start of c).
- Milestone: `Release :milestone, rel, after qa, 0d`.
- Times: `dateFormat HH:mm` then `Talk :t1, 09:00, 45m`.

## Pitfalls
- With two parts the first is the start, never an id: `Design :des1, 3d` throws "Invalid date". Write `Design :des1, 2025-01-06, 3d` or `Design :3d`.
- Dates must match `dateFormat` exactly: with `YYYY-MM-DD`, `15/01/2025` throws "Invalid date".
- Units are single letters: `3days` is ignored (zero length); write `3d`.
- No `:` in task names; no `#` after the `:` (fails).
- `after x` with an unknown id silently starts today: declare `x` as a task id.
- A milestone still needs a duration: `Release :milestone, rel, after qa` throws; add `, 0d`.

## Example
```mermaid
gantt
  title Website launch
  dateFormat YYYY-MM-DD
  axisFormat %b %d
  excludes weekends
  section Design
    Research       :done, res, 2025-01-06, 5d
    Wireframes     :active, wf, after res, 1w
  section Build
    API            :crit, api, after wf, 10d
    Frontend       :fe, after wf, 2025-02-07
    QA             :qa, after api fe, 3d
  section Launch
    Release        :milestone, rel, after qa, 0d
```
