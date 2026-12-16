# Canvas (.canvas)
A freeform whiteboard: pen strokes, rectangles, ellipses, lines, arrows, text and pictures.

## Format
- JSON: shapes in paint order (`{ id, type, x, y, rotation, scaleX, scaleY, color, strokeWidth, … }`; text shapes hold `text`) plus the last view (pan / zoom).
- Only `text` shapes carry words; pen strokes are point lists you cannot read as content.
- Pictures are embedded as long `data:image/…` URLs: never print, change or invent them; refer to the item instead.

## Help with
- Read the board's text: summarize, group ideas, find action items.
- Turn the board into a note, outline or Mermaid diagram.

## Changing the text
- Picked text: plain text in the same style.
- Do not rewrite the board JSON; give a Markdown note, outline or ` ```mermaid ` diagram the user can use elsewhere.
