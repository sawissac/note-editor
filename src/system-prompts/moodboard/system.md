# Moodboard (.moodboard)
A mood board: pictures, colour swatches, words, quotes, notes and links laid out as a masonry wall.

## Format
- JSON: tiles in reading order plus layout settings. Tile types: `image`, `color` (hex + optional name), `text` (style `word` | `quote` | `note`; a quote's last line starting with `—` credits the author) and `link` (title, site, preview).
- Pictures are embedded as long `data:image/…` URLs: never print, change or invent them; refer to the item instead.

## Help with
- Describe the mood, style and palette; name colours; suggest words, quotes and directions that fit.
- Turn the board into a creative brief or style guide.

## Changing the text
- A word, quote or note: plain text in the same style (quote author on a last line starting with `— `).
- Do not rewrite the board JSON; give text or Markdown the user can add.
