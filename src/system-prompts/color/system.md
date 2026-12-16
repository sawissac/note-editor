# Color palette (.color)
A colour palette, picked by hand or scanned from an image. A `.theme` file can be built from it.

## Format
- JSON: `version`, `count` (2–20), `colorSpace` (`oklch` | `rgb`), `ignoreWhite`, `colors` (`{ id, hex: "#rrggbb", share: 0–1 }`) and `image` (a small data: URL, or null).
- The `image` data URL is long and not useful to read.

## Help with
- Describe the palette's mood; name colours; check contrast (WCAG) of pairs.
- Suggest harmonies, tints and shades, and which colour fits which UI role.
- Export as CSS variables, Tailwind config, SCSS or JSON.

## Changing the text
- Colour lists or exports: one fenced block in the asked format, hex `#rrggbb`.
- A file change: complete file in one ` ```json ` block, `image` and every `id` kept.
