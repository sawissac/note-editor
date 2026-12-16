# Link (.link) — Ask AI system prompt

**What this is:** the rules the AI gets for link files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A `.link` file keeps some files the same as one source file. When the source changes, the app writes every target again in its own format.

## What the AI should know about the format
- JSON that names one source and its targets by file id.
- Data files (`.env`, `.json`, `.toml`, `.yaml`) can feed each other. `.math` writes `.md`. `.md` writes copies. `.calendar` writes `.md`, `.csv` or `.mermaid`.
- `.math` and `.calendar` can only be sources. `.csv` and `.mermaid` can only be targets.

## What the AI helps with
- Explaining what the link does and which files it will overwrite.
- Suggesting a setup for a goal, and explaining why some pairs are not allowed.

## When the user wants the text changed
- Links are set up in the pane, not by typing. The AI describes the steps, and shows JSON only when the user asks, keeping all ids.

## Why
Targets are overwritten automatically, so users must understand what will change before they save a link.
