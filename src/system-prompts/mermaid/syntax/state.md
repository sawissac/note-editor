# State — `stateDiagram-v2` (also `stateDiagram`)
Use for: lifecycles and state machines (order status, UI modes).
Direction: `direction LR` (or `TB`, `BT`, `RL`) on its own line.

## Syntax
- Start/end: `[*] --> Idle` · `Done --> [*]`.
- Transition: `Idle --> Loading` · with event `Loading --> Idle : done`.
- Description: `state "Waiting for payment" as Waiting` · or `Paid : Payment received`.
- Composite: `state Active {` … `}` (own `[*]` inside; nesting allowed). Label it: `state "Active mode" as Active {`.
- Parallel regions: `--` on its own line inside a composite.
- Pseudo-states: `state fork1 <<fork>>` · `state join1 <<join>>` · `state check <<choice>>`.
- Notes: `note right of A : text` (or `left of`) · multi-line `note left of A` … `end note`.
- Style: `classDef bad fill:#fee2e2,stroke:#dc2626,color:#450a0a` then `class A bad` or `A:::bad --> B`; one state `style A fill:…`.

## Pitfalls
- Ids are letters, digits, `_`: `in-progress --> done` fails; use `in_progress`.
- Spaces in a bare id silently break: `Waiting for payment --> Paid` becomes `payment --> Paid`. Use `state "…" as Id`.
- `;` in a transition label silently cuts it (`a; b` shows "a"); `::` fails. Single `:` is fine: `A --> B : at 10:00`.
- No `note over`; only `left of` / `right of`.
- No flowchart syntax: `A -->|go| B` makes a state named `|go|`, `A[Idle]` an id `A[Idle]`, `A -> B` fails. Write `A --> B : go`.

## Example
```mermaid
stateDiagram-v2
  direction LR
  state "Waiting for payment" as Waiting
  state check <<choice>>
  [*] --> Draft
  Draft --> Waiting : submit
  Waiting --> check : payment result
  check --> Paid : approved
  check --> Draft : declined
  state Paid {
    [*] --> Packing
    Packing --> Shipped : ship
    Shipped --> [*]
  }
  Paid --> [*]
  note right of Draft : Editable by customer
  classDef warn fill:#fef9c3,stroke:#ca8a04,color:#422006
  class Waiting warn
```
