# Kanban — `kanban`
Use for: task boards with columns (Todo / Doing / Done), sprint and status boards.
Structure comes only from indentation: columns at one level, cards indented under them.

## Syntax
- Column: `todo[To do]` (or bare `Todo`), all columns at the same indent (2 spaces).
- Card: indented under its column: `    t1[Write docs]`. Give every card its own id.
- Card metadata after the label: `t1[Fix login]@{ assigned: 'alice', ticket: 'ABC-12', priority: 'High' }`.
- `priority`: `'Very High'` · `'High'` · `'Medium'` · `'Low'` · `'Very Low'`.
- Metadata may span lines: `@{` … `}` with one `key: value` per line.
- Label with `( ) [ ]`: `t1["Login (v2)"]`.
- Empty column: just the column line with nothing under it.

## Pitfalls
- No blank line between `kanban` and the first column; it fails.
- A card at the column indent becomes a new column. Indent cards deeper than columns.
- The first line sets the column level: start with a column, never a card.
- No nested sub-cards: deeper indent is flattened into the column. Put detail in the label or metadata.
- Unquoted parens or brackets in a label fail: `t1[Login (v2)]` → `t1["Login (v2)"]`.
- Don't set `shape` in metadata (`shape: kanbanItem` fails); cards need no shape.

## Example
```mermaid
kanban
  backlog[Backlog]
    b1[Dark mode]@{ priority: 'Low' }
    b2["Export to PDF (beta)"]
  todo[To do]
    t1[Write API docs]@{ assigned: 'maya', ticket: 'DOC-14' }
  doing[In progress]
    d1[Fix login bug]@{ assigned: 'sam', ticket: 'BUG-221', priority: 'Very High' }
    d2[Payment retries]@{ priority: 'High' }
  review[Review]
  done[Done]
    x1[Onboarding emails]
```
