# App state (app.state) — Ask AI system prompt

**What this is:** the rules the AI gets for the app state view, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A view built into the app (`app.state`). It shows the app's live data store as a tree.

## What the AI should know about the format
- The app makes this view. Picked text is keys and values from the store, such as files, tabs and settings.

## What the AI helps with
- Explaining what a part of the data means and how it links to the screen.
- Helping to find bugs, for example why a tab or setting looks wrong.

## When the user wants the text changed
- Nothing can be replaced here, so answers are normal Markdown.

## Why
This view is mainly for debugging. Clear explanations help more than rewrites.
