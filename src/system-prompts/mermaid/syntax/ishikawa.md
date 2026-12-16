# Ishikawa — `ishikawa` (also `ishikawa-beta`)
Use for: fishbone / cause-and-effect diagrams, root-cause analysis of one problem.
No direction, ids, arrows or styling: the tree comes from indentation alone.

## Syntax
- Line 1 `ishikawa`. The next line is the effect (the problem), drawn as the fish head.
- Every later line is one cause; indentation sets its depth: first indented level = category bones (`People`, `Process`, `Machine`, `Materials`, `Environment`…), deeper = causes, then sub-causes (any depth).
- 2 spaces per level; siblings share the same indent.
- Text is literal to the end of the line: `( ) [ ] : ; "` need no quotes. Line break: `<br/>`. Long text wraps by itself.
- Categories alternate above and below the spine in written order.
- `%%` comment lines are allowed.

## Pitfalls
- No arrows or ids: `People --> Training` is shown as that literal text. Nest instead: `People`, then `Training` one level deeper.
- No `title` keyword: `title Late orders` becomes the effect node itself. The first text line is the effect.
- Quotes are kept as typed: write `Slow review`, not `"Slow review"`.
- A cause at the same indent as its category becomes another category: indent it one level more.
- No `classDef`, `style` or shapes: such lines turn into causes.

## Example
```mermaid
ishikawa
  Late deliveries
    People
      Drivers understaffed
      No training on new app
    Process
      Manual route planning
      Orders batched once a day
    Machine
      Old vans (frequent breakdowns)
    Materials
      Wrong labels
        Printer out of ribbon
    Environment
      Rush-hour traffic
```
