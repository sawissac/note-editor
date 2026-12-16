# Block diagram — `block` (also `block-beta`)
Use for: layouts of boxes on a grid you control (system blocks, page regions, hardware) when exact placement matters more than auto-layout.

## Syntax
- Grid: `columns 3` (or `columns auto`); blocks fill left→right, wrapping to the next row.
- Several blocks per line, space-separated: `a["API"] b["DB"] c`; a bare id shows the id as text.
- Width in columns: `a["Header"]:3` · empty cell: `space` · `space:2`.
- Shapes (label always quoted): `a["box"]` · `a("round")` · `a(["pill"])` · `a[["sub"]]` · `a[("db")]` · `a(("circle"))` · `a((("double")))` · `a>"flag"]` · `a{"diamond"}` · `a{{"hex"}}` · `a[/"para"/]` · `a[\"alt"\]` · `a[/"trap"\]` · `a[\"inv"/]`.
- Arrow block: `next<["Go"]>(right)` · dirs `right` `left` `up` `down` `x` `y`, combined `(up, down)`.
- Nested group: `block:grp["Group"]:2` … `end` (own `columns` inside) · unnamed: `block` … `end`.
- Edges, one per line: `a --> b` · `a --- b` · `a -.-> b` · `a ==> b` · label `a -- "calls" --> b`. Edges may target a group id.
- Style: `classDef hot fill:#fee2e2,stroke:#dc2626,color:#450a0a` then `class a hot` · `style a fill:…`.

## Pitfalls
- Labels must be quoted: `a[Web App]` fails → `a["Web App"]`. Same for edge labels and arrow blocks.
- Ids cannot contain `-`: `my-node` fails → `my_node`.
- No chained edges: `a --> b --> c` breaks → `a --> b` and `b --> c` on separate lines.
- No `:::class` shorthand (fails) and no markdown labels ``"`**x**`"`` (fails); use `class a hot`.
- `end` closes a group; never use it as an id.

## Example
```mermaid
block
  columns 3
  web["Web app"]:3
  space
  arrow<["HTTPS"]>(down)
  space
  block:backend["Backend"]:3
    columns 2
    api["API"] worker["Worker"]
  end
  db[("Postgres")] cache[("Redis")] queue[["Queue"]]
  api --> db
  api -- "cache" --> cache
  worker -.-> queue
  classDef hot fill:#fee2e2,stroke:#dc2626,color:#450a0a
  class db hot
```
