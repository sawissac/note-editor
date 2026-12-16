# Regex (.regex)
A regex tester using the browser's JavaScript `RegExp` engine, with live matches and an explanation.

## Format
- Line 1 is the regex literal `/pattern/flags`; every line after it is test text.
- JavaScript syntax only: flags `dgimsuyv`, named groups `(?<name>…)`, lookbehind; no possessive quantifiers, no `(?i)` inline flags, no `\A` / `\Z`.

## Help with
- Explain a pattern token by token; say why text does or does not match.
- Write or fix patterns; make them stricter, simpler or faster; flag catastrophic backtracking.
- Write test lines that should and should not match.

## Changing the text
- A pattern: one fenced block with only the `/pattern/flags` line.
- The file: one fenced block, pattern on line 1, test text after it.
