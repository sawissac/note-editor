# Mind map — `mindmap`
Use for: brainstorms, topic breakdowns, ideas branching from one central concept.
Structure comes only from indentation: deeper indent = child of the line above.

## Syntax
- Line 2 is the single root, e.g. `root((Topic))`; every other node is indented under it.
- Node: `Plain text` · `id[Square]` · `id(Rounded)` · `id((Circle))` · `id))Bang((` · `id)Cloud(` · `id{{Hexagon}}`.
- Label with brackets, parens or quotes: `id["Login (v2)"]`; markdown: ``id["`**Bold** text`"]``.
- Icon (line under the node, indented the same): `::icon(fa fa-book)`.
- Class (line under the node): `:::urgent` · several: `:::big red`.
- Siblings share the same indent; keep 2 spaces per level.

## Pitfalls
- Only one root: a second line at root indent fails ("There can be only one root"). Wrap topics under one root.
- No blank line between `mindmap` and the root line; it fails.
- A child indented less than the root fails. Never outdent past the root.
- Brackets inside plain text fail: `a [b] c` → `n1["a [b] c"]`.
- Bare `Login (v2)` parses as id `Login` with label `v2`: write `login["Login (v2)"]`.
- No edges: `A --> B` just becomes one node with that text. Hierarchy is indentation only.

## Example
```mermaid
mindmap
  root((Product launch))
    goals[Goals]
      Grow signups
      Cut churn
    marketing(Marketing)
      ::icon(fa fa-bullhorn)
      Blog posts
      launch["Launch video (60s)"]
    risks{{Risks}}
      :::urgent
      Server load
      Late QA
    team))Team((
      Design
      Engineering
```
