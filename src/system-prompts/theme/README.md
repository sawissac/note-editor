# Theme (.theme) — Ask AI system prompt

**What this is:** the rules the AI gets for theme files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A colour theme for the whole app. It sets every `--app-*` colour. "Apply to app" changes the app's colours.

## What the AI should know about the format
- JSON with a `name`, the `theme` (each token and its colour), the `palette` it was made from, and maybe the `.color` file it came from.
- Colours are `#rrggbb`, or `rgba(…)` when they are see-through.

## What the AI helps with
- Explaining what each token colours; checking that text is easy to read on its background.
- Making a theme from a mood or brand colour; making light or dark versions.

## When the user wants the text changed
- A change comes back as the full file in one `json` code block, with every token, also the ones that did not change.

## Why
A missing token falls back to the default colour, so a theme with gaps looks broken. Poor contrast makes the app hard to read.
