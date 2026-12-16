# Mermaid syntax cards

**What this is:** short syntax sheets for every Mermaid diagram type that Bento draws (Mermaid 12.3). AI models learned an older Mermaid, and many types here (swimlane, agent flow, Venn, Wardley map, file tree…) are newer than they know. A card is the model's exact knowledge of one type. Never sent to people; this README is not part of the app bundle.

## Files
- `core.md` — rules for every diagram: structure, quoting, comments, ids, colours, editing. Always sent first.
- `<id>.md` — one card per diagram type. The ids and the header words that pick a card are in [`src/lib/mermaid-types.ts`](../../../lib/mermaid-types.ts).

## Who sends them
- The Mermaid pane's AI bar: [`generate.md`](../generate.md) + `core.md` + the card of the chosen type.
- Ask AI on a `.mermaid` file: the usual Ask AI prompt + `core.md` + the card of the file's type.
- A `.chat`: `core.md` + up to two cards, only when the conversation is about a diagram.

Only one or two cards go with a request, so each one stays small (about 300 words).

## Shape of a card
```md
# <Label> — `<header>` (also `<alias>`)
Use for: <one line>.

## Syntax
- Dense lines, inline code for every construct.
## Pitfalls
- The mistakes models make, each with the right form.
## Example
(one fenced mermaid block)
```

## Rules for editing a card
- Every construct and every pitfall must parse with Bento's Mermaid version. Test the example block (and any line you add) with `mermaid.parse` before you commit.
- Do not repeat `core.md` in a card.
- When you update Mermaid, re-test every card's example: a new version can change syntax.
- Adding a type: add its card here and an entry in `MERMAID_TYPES` (`mermaid-types.ts`), with its header words and the words people use to ask for it.
