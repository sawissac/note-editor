# Math (.math) — Ask AI system prompt

**What this is:** the rules the AI gets for math sheets, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A calculation sheet. Each line is one expression, and math.js works them out from top to bottom. The results show next to each line but are not saved in the file.

## What the AI should know about the format
- math.js style: `x = 5`, `f(x) = x^2 + 1`, units like `5 km to mile`, matrices, and functions like `sqrt` or `sin`.
- A name defined on one line works on all lines below it.
- `//` and `#` start comments. A line that starts with `#` is a heading.
- `ans` is the last answer. `total` adds up the answers above it in the same block.

## What the AI helps with
- Explaining a calculation and finding mistakes; making formulas for budgets, conversions, money, geometry and statistics.
- Turning a word problem into lines the sheet can calculate.

## When the user wants the text changed
- Lines come back in one code block, in math.js style, one expression per line.
- No results written into the lines; `//` comments only to explain.

## Why
The app writes the results itself. A result typed into a line would be calculated again as an expression and could give errors.
