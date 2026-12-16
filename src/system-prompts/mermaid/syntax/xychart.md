# XY chart — `xychart` (also `xychart-beta`)
Use for: bar and line charts of numbers over categories or a numeric range.
Orientation: `xychart` vertical bars (default) · `xychart horizontal`.

## Syntax
- Title: `title "Monthly sales"` (always quote).
- Category x-axis: `x-axis [jan, feb, mar]` · with title `x-axis "Month" [jan, feb, mar]` · text with spaces: `x-axis ["Q1 2024", "Q2 2024"]`.
- Numeric x-axis: `x-axis "Year" 2000 --> 2010`.
- Y-axis: `y-axis "Revenue (USD)" 0 --> 5000` · title only `y-axis "Count"` · range only `y-axis 0 --> 50`.
- Series: `bar [120, 90, 150]` · `line [100, 110, 130]` · named `bar "Revenue" [..]` · several series allowed, drawn in order.
- Numbers: `-1.5`, `0`, `.5`; one value per x category, same order.
- Point labels on a line: `line [10 "low", 40 "peak"]`.

## Pitfalls
- At least one `bar` or `line`; without one nothing renders ("No Plot to render").
- Quote titles and any text with `( ) $ %` or spaces: `title Sales (EU)` fails → `title "Sales (EU)"`; `y-axis Revenue (USD) 0 --> 10` fails → `y-axis "Revenue (USD)" 0 --> 10`.
- Unquoted spaces are glued: `[Q1 2024]` shows `Q12024` → `["Q1 2024"]`.
- Double quotes only: `x-axis 'Month' [..]` fails.
- No thousands separators: `[1,000, 2,000]` becomes 4 values → `[1000, 2000]`. No `%`: `[10%]` fails → `[10]`.
- The y-axis takes no categories: `y-axis [a, b]` fails; use `xychart horizontal` to flip.
- Keep each data array on one line; a line break inside `[..]` fails.

## Example
```mermaid
xychart
  title "Revenue vs target 2025"
  x-axis "Month" [Jan, Feb, Mar, Apr, May, Jun]
  y-axis "Revenue (k USD)" 0 --> 120
  bar "Revenue" [42, 55, 61, 78, 90, 104]
  line "Target" [50, 55, 60, 70, 85, 100]
```
