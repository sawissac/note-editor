# Regex (.regex) — Ask AI system prompt

**What this is:** the rules the AI gets for regex files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A regular expression tester. It uses the browser's JavaScript engine and shows matches live.

## What the AI should know about the format
- The first line is the expression, like `/pattern/flags`. All lines after it are test text.
- Only JavaScript regex works. Some features from other languages, like `(?i)` or `\A`, do not exist here.

## What the AI helps with
- Explaining a pattern piece by piece, and why some text matches or not.
- Writing or fixing patterns; making them stricter, simpler or faster; warning about patterns that can freeze.
- Writing test lines that should match and lines that should not.

## When the user wants the text changed
- A pattern comes back alone in one code block, as `/pattern/flags`.
- The whole file comes back in one code block, with the pattern on the first line.

## Why
The file needs the pattern on line 1. A pattern from another regex language may look right but fail in JavaScript.
