# Agent flow — `agentflow-beta` (direction on the header: `agentflow-beta LR`)
Use for: AI agent / LLM workflows — tasks, tool calls, decisions, user inputs, reference docs, failure paths.
Direction: `TB` (default), `LR`, `TD`, `BT`, `RL`.

## Syntax
- Six shapes only: task `id[Text]` or `id(Text)` · tool `id[[Text]]` · input `id[/Text/]` · decision `id{Text}` · action `id{{Text}}` · reference doc `id@{ shape: refdoc, label: "Style guide" }`.
- By name: `id@{ shape: tool }` — `task`, `tool`, `input`, `decision`, `action`, `refdoc`.
- Three edges: `a --> b` sequence · `a -.- doc` reference (to a `refdoc`) · `f --x err` failure (from a flow).
- Labels on `-->`: `a -->|yes| b` · `a -- no --> b`. `a --> b --> c` and `a --> b & c` work.
- Group: `flow id["Title"]` … `end`; flows nest; edges may target a flow id. Collapse one: `id@{ view: collapsed }`.
- Nodes no flow may own: `global` … `end`.
- External system: `connector gh["GitHub"]` (one line); a tool uses it: `search[[Search issues]]@{ connectorRef: gh }`.
- Meaning on a node or edge: `@{ instruction: "Keep it short", description: "Summarizer" }`; edge id: `a e1@--> b` then `e1@{ … }`.
- Style: `classDef`, `class`, `:::`, `style` as in flowchart.

## Pitfalls
- `subgraph` fails: use `flow id["Title"]` … `end`.
- `==>`, `-.->`, `---`, `<-->`, `--o` fail: only `-->`, `-.-`, `--x`.
- `((…))`, `([…])`, `[(…)]`, `>…]` are not agentflow shapes: they render as a plain task.
- Shape names are lowercase: `shape: tool`, never `Tool`.
- Quote a label holding `%`: `a["50% done"]`.

## Example
```mermaid
agentflow-beta LR
  q[/User question/] --> triage{Needs search?}
  connector gh["GitHub"]
  flow research["Research"]
    search[[Search issues]]@{ connectorRef: gh }
    search --> summarize[Summarize findings]
  end
  triage -->|yes| search
  triage -->|no| answer{{Send answer}}
  summarize --> answer
  answer -.- guide@{ shape: refdoc, label: "Tone guide" }
  research --x fail[Report failure]
  answer@{ instruction: "Cite issue numbers" }
```
