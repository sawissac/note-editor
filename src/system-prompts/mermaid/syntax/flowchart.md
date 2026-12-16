# Flowchart — `flowchart TD` (also `graph`, `flowchart-elk`)
Use for: processes, decisions, pipelines, systems as boxes and arrows.
Direction: `TD`/`TB` top→down, `BT`, `LR` left→right, `RL`.

## Syntax
- Nodes: `id[Text]` box · `id(Text)` rounded · `id([Text])` pill · `id{Text}` decision · `id[(Text)]` database · `id((Text))` circle · `id>Text]` flag · `id{{Text}}` hexagon · `id[/Text/]` input/output · `id[[Text]]` subroutine.
- Any shape: `id@{ shape: cyl, label: "Orders" }` (rect, rounded, stadium, diam, hex, cyl, circle, doc, docs, cloud, delay, fork, hourglass, bolt, tri, text…).
- Edges: `A --> B` · `A --- B` line · `A -.-> B` dotted · `A ==> B` thick · `A ~~~ B` invisible · `A --o B` · `A --x B` · `A <--> B`.
- Edge labels: `A -->|Yes| B` or `A -- Yes --> B`. Chains: `A --> B --> C`. Fan: `A --> B & C`.
- Groups: `subgraph id ["Title"]` … `end`; `direction LR` as its first line. Edges may target a group id.
- Style: `classDef ok fill:#dcfce7,stroke:#16a34a,color:#052e16` then `class a,b ok` or `a:::ok`. One node: `style a fill:…`. Edge n (0-based, in written order): `linkStyle 0 stroke:#dc2626`.
- Markdown label: ``A["`**Bold** _italic_`"]``.
- Link: `click a href "https://…" _blank`.

## Pitfalls
- Unquoted `(` `)` `{` `}` inside a label or edge label break parsing: `A["Login (v2)"]`, `A -->|"yes (ok)"| B`.
- `end` is reserved: `A --> End` or `A --> done`, never `A --> end`.
- Ids cannot have spaces: `myNode`, `my_node`, `my-node`.
- Give a node its label once, then use the bare id.
- `A---oB` / `A---xB` read as circle / cross edges: put a space, `A --- ops`.

## Example
```mermaid
flowchart LR
  start([Start]) --> form[/Enter email/]
  form --> check{Valid?}
  check -->|No| form
  check -->|Yes| save[(Users DB)]
  save -.-> mail>Send welcome]
  mail ==> done([Done])
  subgraph auth ["Auth service (v2)"]
    direction TB
    check
    save
  end
  classDef ok fill:#dcfce7,stroke:#16a34a,color:#052e16
  class done ok
```
