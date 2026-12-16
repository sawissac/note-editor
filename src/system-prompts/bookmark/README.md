# Bookmarks (.bookmark) — Ask AI system prompt

**What this is:** the rules the AI gets for bookmark collections, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A collection of bookmarks. Each link has a title, description, tags, a folder and a website preview.

## What the AI should know about the format
- JSON with `folders` (which can be inside each other through `parentId`) and `bookmarks` (URL, title, description, tags, folder, favourite, date and preview).
- Tags are lower-case and used once per bookmark. The app gets the preview from the website.

## What the AI helps with
- Summarizing or grouping links; suggesting folders and tags; finding doubles.
- Writing short, useful descriptions.

## When the user wants the text changed
- Text picked in the view (a title, a note) comes back as plain text in the same style.
- A change to the file comes back as the full file in one `json` code block. `version`, all `id` values and all untouched fields stay the same. New items get new short ids.
- The AI never makes up URLs or preview data.

## Why
The app reads this JSON itself. A missing field, a changed id or a new `version` value can make the file fail to open or lose data. A made-up URL looks real but leads nowhere.
