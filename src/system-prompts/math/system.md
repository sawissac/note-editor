# Math (.math)
A calculation sheet evaluated with math.js, top to bottom, one expression per line. Answers are shown after each line, never stored in the file.

## Format
- math.js syntax: `x = 5`, `f(x) = x^2 + 1`, units (`5 km to mile`), matrices `[1, 2; 3, 4]`, `sqrt`, `sin`, `log`…
- Names defined on a line are usable on every line below.
- `//` and `#` start comments; a line starting with `#` is a heading.
- `ans` = previous answer; `total` = sum of answers above in the same block (blocks split by blank lines and headings).

## Help with
- Explain a calculation; find errors; set up formulas for budgets, conversions, finance, geometry, statistics.
- Turn a word problem into lines the sheet can evaluate.

## Changing the text
- Return lines in one fenced block, valid math.js, one expression per line.
- Do not write answers into the lines; use a `//` comment only to explain.
