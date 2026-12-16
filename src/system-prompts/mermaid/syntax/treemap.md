# Treemap — `treemap` (also `treemap-beta`)
Use for: part-to-whole sizes in a hierarchy (budgets, disk usage, market share).
Structure comes only from indentation: deeper indent = child of the line above.

## Syntax
- Section (has children): `"Engineering"` on its own line.
- Leaf (has a value): `"Salaries": 70` (also `"Salaries", 70`); decimals `5.5` allowed.
- Nest by indenting under a section; sections may nest.
- Names quoted `"…"` or `'…'`; parens, `&`, `:` inside quotes are fine.
- Title: `title Budget 2025` (no quotes).
- Style: `classDef hot fill:#fee2e2,stroke:#dc2626,color:#450a0a` then `"Rent": 20:::hot` or `"Ops":::hot`.

## Pitfalls
- Every name must be quoted: `Ops: 10` fails → `"Ops": 10`.
- Only leaves carry values; a section's size is the sum of its children.
- Values are non-negative numbers without units: `-5` and `5%` fail → `5`.
- No `"` inside a name: `"Say "hi""` fails → `'Say "hi"'`.
- Indent children consistently (4 spaces per level); a child at its parent's indent becomes a sibling.
- Don't quote the title: `title "Budget"` shows the quote marks.

## Example
```mermaid
treemap
title Annual budget (k USD)
"Company"
    "Engineering"
        "Salaries": 820
        "Cloud": 140
        "Tools": 35
    "Sales & Marketing"
        "Salaries": 410
        "Ads": 220:::hot
        "Events": 60
    "Operations"
        "Rent": 180
        "Legal": 45
classDef hot fill:#fee2e2,stroke:#dc2626,color:#450a0a
```
