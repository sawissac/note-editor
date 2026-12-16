# Wardley map — `wardley-beta`
Use for: value chains by user visibility (up) and evolution (genesis → commodity).
Positions are `[visibility, evolution]`, decimals 0.0–1.0; visibility 1.0 = top.

## Syntax
- Header: `wardley-beta`. Optional `title Text`, `size [1100, 800]`.
- Axis: `evolution Genesis -> Custom Built -> Product -> Commodity` · boundary `Genesis@0.17` · two-line `Genesis / Concept`.
- User need: `anchor Business [0.95, 0.63]`.
- Component: `component Cup of Tea [0.79, 0.61]`; quote other symbols: `component "Node.js" [0.40, 0.55]`.
- Extras, in order: `component Kettle [0.43, 0.35] label [-10, 5] (build) inertia` — also `(buy)` `(outsource)` `(market)`.
- Links: `A -> B` · dashed `A -.-> B` · noted `A -> B ; must be hot` · flow `A +> B` `A +< B` `A +<> B` `A +'cash'> B`.
- Movement: `evolve Kettle 0.62` (target evolution).
- Pipeline: `pipeline Kettle {`, lines `component Gas [0.30]` (evolution only), `}`.
- Text: `note "Text" [0.30, 0.75]` · `annotation 1, [0.48, 0.38] "Text"` · legend `annotations [0.97, 0.05]`.
- Forces: `accelerator Open source [0.70, 0.40]` · `deaccelerator Regulation [0.50, 0.60]`.

## Pitfalls
- Numbers need a decimal point: `[1.0, 0.5]`, `evolve A 0.80`; `[1, 0]` fails.
- Links and `evolve` must use a declared name exactly, else silently dropped.
- Link note uses `;`, never `:`. Extras order is fixed.
- `note` text is quoted. Unquoted names cannot hold `.` `/` `:`.
- `pipeline` needs a same-named component, `{` on its header line.

## Example
```mermaid
wardley-beta
  title Tea shop
  anchor Business [0.95, 0.63]
  component Cup of Tea [0.79, 0.61] label [19, -4]
  component Hot Water [0.52, 0.80]
  component Kettle [0.43, 0.35] (build) inertia
  component Power [0.10, 0.70] (outsource)
  Business -> Cup of Tea
  Cup of Tea -> Hot Water ; must be hot
  Hot Water -> Kettle
  Kettle -.-> Power
  evolve Kettle 0.62
  pipeline Kettle {
    component Electric [0.55]
    component Gas [0.30]
  }
  note "Standardising power" [0.30, 0.75]
```
