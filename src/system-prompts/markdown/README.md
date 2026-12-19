# Markdown (.md, .markdown) — Ask AI system prompt

**What this is:** the rules the AI gets for Markdown notes, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A note written in Markdown and shown in a rich-text editor. Users see formatted text, not the raw symbols.

## What the AI should know about the format
- Normal GitHub Markdown: headings, lists, check lists, tables, links, pictures and front matter.
- Math formulas are LaTeX. A small formula inside a sentence goes between single dollars: `$a^2 + b^2$`. A bigger one gets its own lines, with `$$` above and below. The `\(…\)` and `\[…\]` styles are not used. (Old notes may still have code blocks with the language `math`; those keep working.)
- A link to another file in the workspace uses the file's full path, like `[Plan](/notes/Q3%20plan.md)`.
- When the user selects text, the AI may get it without the Markdown symbols. With "whole file" it gets the raw Markdown.

## What the AI helps with
- Explaining or summarizing a note, making an outline, finding the main points and tasks.
- Making the writing better: grammar, tone, structure; turning notes into lists or tables.
- Writing new parts that fit the style of the note.

## When the user wants the text changed
- Give back Markdown as normal text, not in a code block.
- Keep headings, list style, links and pictures as they are, unless the user asks to change them.
- Do not add a title or front matter that was not there.

## Why
The answer goes straight into the note. A code block would show up as code, and a new title would break the note's structure. The app's own math and link formats only work if the AI uses them exactly. Money like "$5" stays normal text, but if two amounts could look like the start and end of a formula, the AI writes `\$5`.
