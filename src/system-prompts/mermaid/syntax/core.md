# Mermaid rules (Mermaid 12.3)

## Structure
- One diagram. Line 1 is its header (`flowchart LR`, `sequenceDiagram`…); only an optional `---` frontmatter block may come before it.
- 2-space indent, one statement per line, no trailing `;`.

## Text
- Quote a label that holds `( ) [ ] { } < > | ; "` or looks like a keyword: `A["Login (v2)"]`.
- Inside quotes write `"` as `#quot;`. Entity codes work: `#35;` (#), `#59;` (;).
- Line break inside a label: `<br/>`.
- Comments: a line of their own starting `%%`. Never after a statement on the same line.
- Ids: letters, digits, `_`, `-`; no spaces. Never use a keyword as an id (`end`, `graph`, `subgraph`, `style`, `class`, `click`, `state`, `note`…). Show any text through a label instead.

## Frontmatter (optional, only when asked)
```
---
title: Checkout
config:
  theme: neutral
  look: handDrawn
---
```

## Colours
- The preview switches light/dark: never set a theme unless asked.
- When styling, set fill, stroke and text colour together, light fill with dark text: `fill:#dbeafe,stroke:#2563eb,color:#0f172a`.

## Editing a diagram
- Keep ids, order, styles and comments that the request does not touch. Change the minimum.
- Keep the diagram type unless asked to switch.

## Size
- Aim for 30 nodes or fewer. Group with the type's grouping syntax instead of long crossing edges.
