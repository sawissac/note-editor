# Plain text (.txt) — Ask AI system prompt

**What this is:** the rules the AI gets for plain text files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A plain text file. Files with unknown types also open here, so the AI looks at the file name to find the real format.

## What the AI should know about the format
- No formatting. Markdown symbols show as normal characters.
- If the name or text shows a known format (code, settings, data), the AI follows the rules of that format.

## What the AI helps with
- Explaining, summarizing, checking spelling, translating and reordering text.
- Cleaning text: line breaks, spaces, lists, double lines.

## When the user wants the text changed
- Plain text without Markdown, with the same kind of line breaks.
- Code or data comes back in one code block in its own language.

## Why
In a plain text file, `**bold**` stays `**bold**`. The answer must look right without formatting.
