# Logger (.logger) — Ask AI system prompt

**What this is:** the rules the AI gets for logger files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A `.logger` file records what the user does in the app into a `.log` file, one line for each action. It works in the background.

## What the AI should know about the format
- JSON settings: on or off, which `.log` file to write to, all files or only picked ones, and which kinds of events (`files`, `tabs`, `edits`, `workspace`).
- A log line looks like `2026-12-05 14:03:22 [files] Created docs/notes.md`.

## What the AI helps with
- Explaining the settings and which events will be written.
- Suggesting settings for a goal, such as tracking only one folder.

## When the user wants the text changed
- Settings are changed in the pane. The AI explains the steps, and shows JSON only when asked, keeping all ids.

## Why
The pane is the safe way to change settings. JSON typed by hand can point to the wrong file id.
