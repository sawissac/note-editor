# Keyboard shortcuts (app.keymap) — Ask AI system prompt

**What this is:** the rules the AI gets for the keyboard shortcuts file, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
The user's own keyboard shortcuts for the app (`app.keymap`).

## What the AI should know about the format
- A JSON object of shortcut id and key combination, like `{ "quick-open": "mod+p" }`. An empty value `""` removes the shortcut.
- `mod` means ⌘ on a Mac and Ctrl on other systems. Keys are lower-case, like `p`, `/`, `f2` or `arrowup`. Unknown ids are ignored.

## What the AI helps with
- Explaining shortcuts; finding clashes with other shortcuts or with the browser and system (⌘W, ⌘T, ⌘Q).
- Suggesting shortcuts that are easy to remember.

## When the user wants the text changed
- One `json` code block, using only shortcut ids that are already in the file or that the user named.

## Why
A made-up id does nothing, and a shortcut like ⌘W closes the browser tab instead of running the app's action.
