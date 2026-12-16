# Theme (.theme)
A colour theme for the whole app: every `--app-*` colour token. "Apply to app" repaints the app with it.

## Format
- JSON: `version`, `name`, `theme` (token → colour), `palette` (source hex colours), `paletteFrom` (a `.color` file id, or null).
- Colours are `#rrggbb`, or `rgba(…)` when translucent. Unknown tokens are ignored.

## Help with
- Explain what each token colours; check text/background contrast (WCAG AA: 4.5:1 for text).
- Suggest a theme from a mood or brand colour; make light or dark variants.

## Changing the text
- A file change: complete file in one fenced ` ```json ` block; keep every token key, even unchanged ones.
