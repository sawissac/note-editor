# Venn — `venn-beta`
Use for: overlapping sets — what groups share, intersections, "in common".
Up to 3 sets reads best.

## Syntax
- Header: `venn-beta`. Optional `title Text` (no `#` or `;` in it).
- Set: `set A` · labelled `set A["Frontend"]` or `set A[Frontend]` · sized `set A:20` · both `set A["Frontend"]:20`.
- Overlap: `union A,B` · `union A,B["Full stack"]` · `union A,B,C["All three"]:2`. Size = relative area.
- Ids: letters, digits, `_`, `-`; or a quoted name `set "My set"` then `union "My set",B`.
- Items inside a region: indent `text` lines under that `set`/`union` line:
  `text "Python"` · `text python` · `text py["Python 3"]` · `text 42`.
- Style a set or overlap: `style A fill:#dbeafe, stroke:#2563eb, color:#0f172a` · `style A,B fill:#fde68a, fill-opacity:0.4`. Keys: `fill`, `fill-opacity`, `stroke`, `stroke-width`, `color`.

## Pitfalls
- Declare every `set` before a `union` that names it, else "unknown set identifier".
- `union` needs 2+ ids joined by commas: `union A,B`, never `union A & B` or `union A`.
- Labels use square brackets: `set A["Apples"]`, never `set A("Apples")` or `set A : "Apples"`.
- An indented `text` line always belongs to the latest `set`/`union` above it, so `text B "Banana"` fails there: put `text "Banana"` under `set B`.
- `text` with no `set`/`union` above it fails.
- Style fields are comma-separated, never `;`: `fill:#fff, stroke:#000`. Use plain numbers: `stroke-width:4`, not `4px`.

## Example
```mermaid
venn-beta
  title Team skills
  set FE["Frontend"]:20
    text "React"
    text "CSS"
  set BE["Backend"]:20
    text "Postgres"
  set Ops["DevOps"]:12
    text k8s["Kubernetes"]
  union FE,BE["Full stack"]
    text "TypeScript"
  union BE,Ops["Platform"]
  union FE,BE,Ops["Unicorn"]:2
  style FE fill:#dbeafe, stroke:#2563eb, color:#0f172a
```
