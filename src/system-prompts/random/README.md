# Random picker (.random) — Ask AI system prompt

**What this is:** the rules the AI gets for random picker files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A random picker. It draws values from a list.

## What the AI should know about the format
- Plain CSV text. Every cell is one entry, on any line. `a,b,c` and `a,b` with `c` on the next line are the same list.
- A cell with a comma needs quotes, like `"Paris, FR"`. Empty cells are skipped. A value written twice is drawn more often.

## What the AI helps with
- Making lists: names, teams, ideas, test values; using doubles to give some entries more weight.
- Explaining the chance of each result.

## When the user wants the text changed
- The list comes back in one code block, one entry on each line, with quotes where needed.

## Why
A comma inside an entry splits it into two entries unless it has quotes.
