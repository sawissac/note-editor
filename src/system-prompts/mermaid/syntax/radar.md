# Radar — `radar-beta`
Use for: comparing several items across the same criteria (skills, product scores, ratings).

## Syntax
- Title: `title Team skills` (no quotes).
- Axes: `axis speed["Speed"], power["Power"], range["Range"]` · bare ids `axis speed, power` · or one `axis` line each.
- Curve, one number per axis in axis order: `curve alice["Alice"]{4, 3, 5}` · by axis name: `curve bob["Bob"]{ range: 2, speed: 5, power: 3 }`.
- Several curves: one `curve` line each, or `curve a{1, 2}, b{2, 1}`.
- Options, one per line: `max 5` · `min 0` · `ticks 5` · `graticule polygon` (or `circle`) · `showLegend false`.
- Labels quoted `"…"` or `'…'`; parens inside are fine.

## Pitfalls
- Header is exactly `radar-beta`; `radar` fails.
- Labels must be quoted: `axis a[Speed]` fails → `axis a["Speed"]`.
- Ids have no spaces: `axis top speed` fails → `axis top_speed["Top speed"]`.
- Numbers are non-negative: `-1` and `.5` fail → `0`, `0.5`.
- One value per axis: `{1, 2}` for 3 axes is accepted silently; the name form fails instead ("Missing entry for axis").
- Don't quote the title: `title "Skills"` shows the quote marks.
- Set `max` when values don't reach the scale top, so curves compare on a fixed scale.

## Example
```mermaid
radar-beta
  title Laptop comparison
  axis perf["Performance"], battery["Battery"], screen["Screen"], weight["Portability"], price["Value"]
  curve air["Air 13"]{3, 5, 4, 5, 3}
  curve pro["Pro 16"]{5, 4, 5, 2, 2}
  curve budget["Budget 15"]{2, 3, 2, 3, 5}
  max 5
  min 0
  ticks 5
  graticule polygon
```
