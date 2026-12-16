# Quadrant chart — `quadrantChart`
Use for: plotting items on two axes split into four boxes (effort vs impact, priority matrix, risk map).

## Syntax
- `title Feature priority`.
- Axes, low end first: `x-axis Low effort --> High effort` · `y-axis Low impact --> High impact` (or one label only: `x-axis Effort`).
- Quadrant names: `quadrant-1` top right · `quadrant-2` top left · `quadrant-3` bottom left · `quadrant-4` bottom right, e.g. `quadrant-2 Quick wins`.
- Point: `Name: [x, y]` with both values between `0` and `1`: `Search: [0.3, 0.8]`.
- Point style: `Search: [0.3, 0.8] radius: 10, color: #2563eb, stroke-color: #1e3a8a, stroke-width: 2px`.
- Reusable style: `classDef hot color: #dc2626, radius: 8` then `Search:::hot: [0.3, 0.8]`.

## Pitfalls
- Values are `0`, `1` or `0.` decimals only: `1.0`, `1.5`, `50` and `.5` all fail. Scale percentages: 50% → `0.5`, 100% → `1`.
- `(`, `)` or `:` in a point name, axis or quadrant text fail. Quote the text: `"Auth (v2)": [0.5, 0.5]`, `x-axis "Low (cheap)" --> "High (costly)"`.
- Point names may use letters, digits, spaces, `-`, `_`, `&`: `Sign-up flow`, `R&D`.
- The axis arrow is `-->`: `x-axis Low -> High` fails.
- `quadrant-1` is top right, not top left.

## Example
```mermaid
quadrantChart
  title Feature priority
  x-axis Low effort --> High effort
  y-axis Low impact --> High impact
  quadrant-1 Major projects
  quadrant-2 Quick wins
  quadrant-3 Fill-ins
  quadrant-4 Thankless tasks
  Search: [0.3, 0.85]
  Dark mode: [0.2, 0.3]
  SSO login: [0.85, 0.9]
  Export to CSV: [0.15, 0.7]
  "Audit log (v2)": [0.7, 0.4]
  classDef hot color: #dc2626, radius: 8
  Billing:::hot: [0.6, 0.75]
```
