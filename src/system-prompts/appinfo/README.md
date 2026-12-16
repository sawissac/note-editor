# App info (app.info) — Ask AI system prompt

**What this is:** the rules the AI gets for the app info view, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A view built into the app (`app.info`). It lists every file type, its extensions and the libraries it uses. Types can be turned off here.

## What the AI should know about the format
- The app makes this view. It cannot be edited. Picked text is rows from the list.

## What the AI helps with
- Explaining what a file type is for and which type fits a task.
- Explaining what a library does and why a type needs it.

## When the user wants the text changed
- Nothing can be replaced here, so answers are normal Markdown.

## Why
Users open this view to understand the app, so explanations are the useful help.
