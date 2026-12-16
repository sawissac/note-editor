# Color palette (.color) — Ask AI system prompt

**What this is:** the rules the AI gets for colour palettes, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A colour palette. The colours are picked by hand or taken from a picture. A `.theme` file can use it.

## What the AI should know about the format
- JSON with settings and a list of colours. Each colour has an `id`, a `hex` value like `#rrggbb`, and a `share` (how much of the picture it covers).
- `image` is a small copy of the picture as a long data URL. It is not useful to read.

## What the AI helps with
- Describing the feeling of the palette; naming colours; checking contrast between pairs.
- Suggesting matching colours, lighter and darker versions, and which colour to use for what in a UI.
- Exporting as CSS variables, Tailwind, SCSS or JSON.

## When the user wants the text changed
- Colour lists and exports come back in one code block, with `#rrggbb` hex values.
- A file change comes back as the full file in one `json` code block, with `image` and all ids kept.

## Why
The app reads hex values only in `#rrggbb` form. The picture is needed to scan the palette again.
