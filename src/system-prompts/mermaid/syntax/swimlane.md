# Swimlane — `swimlane-beta` (direction on the header: `swimlane-beta LR`)
Use for: cross-functional processes where each lane is a role, team or system.
Direction: `TB` (default) lanes are columns, flow runs down · `LR` lanes are rows, flow runs right · also `TD`, `BT`, `RL`.

## Syntax
- A flowchart with lanes: every flowchart node shape, `id@{ shape: … }`, edge, edge label, `classDef`/`class`/`:::`/`style`/`linkStyle` works the same.
- Lane = a top-level `subgraph id [Title]` … `end`. Inside, declare that lane's nodes, one per line: `order([Place order])`.
- Cross-lane edges: after all lanes, outside every `subgraph`: `order --> check`, `check -->|Yes| invoice`.

## Pitfalls
- Header is `swimlane-beta`; `swimlane`/`swimlanes` fail, and `flowchart` gives no lanes.
- No `lane` or `pool` keyword: a lane is `subgraph … end`.
- An edge written inside a lane pulls both its nodes into that lane: keep edges after the lanes.
- A `subgraph` nested inside a lane is drawn as a plain box, not a lane.
- A node outside every lane lands in an extra untitled lane: put each node in a lane.
- A node listed in two lanes is drawn only in the first.

## Example
```mermaid
swimlane-beta LR
  subgraph customer [Customer]
    order([Place order])
    pay[/Pay invoice/]
  end
  subgraph sales [Sales]
    check{In stock?}
    invoice[Send invoice]
  end
  subgraph warehouse ["Warehouse (EU)"]
    pick[Pick items]
    ship[[Ship parcel]]
  end
  order --> check
  check -->|Yes| invoice
  check -.->|No| order
  invoice --> pay
  pay --> pick --> ship
```
