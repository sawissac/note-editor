# Pie — `pie` (with `showData` to print values)
Use for: parts of a whole, shares and percentages across a few categories.

## Syntax
- Header: `pie` · `pie showData` (legend shows `Label [value]`) · `pie title Traffic sources`.
- Title on its own line also works: `title Traffic sources`.
- Slice: `"Label" : value` — one per line. Label in double (or single) quotes; value a plain number like `42` or `12.5`.
- Mermaid computes the percentages: give raw counts or amounts, they need not add up to 100.
- Slices keep the written order; list them largest first.

## Pitfalls
- Labels must be quoted: `Search : 42` fails; write `"Search" : 42`.
- Values are bare numbers: no `%` (`42%` fails), no thousands separator (`1,200` fails; write `1200`), no leading dot (`.5` fails; write `0.5`).
- Negative values throw. Slices under 1% of the total are dropped from the chart.
- A `"` inside a label: escape it as `\"` (`"The \"best\""`).
- Labels must be unique: a repeated label keeps only its first value.
- Keep it to about 8 slices; group the rest as `"Other"`.

## Example
```mermaid
pie showData
  title Website traffic by source
  "Organic search" : 4210
  "Direct" : 2875
  "Social (paid)" : 1240
  "Email newsletter" : 980
  "Referral" : 515
  "Other" : 180
```
