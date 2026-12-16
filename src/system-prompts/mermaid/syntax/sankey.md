# Sankey — `sankey` (also `sankey-beta`)
Use for: flows and quantities between stages (budgets, energy, traffic, conversions).

## Syntax
- After the header, one CSV row per flow: `source,target,value`.
- Exactly 3 fields; value is a plain number: `10` · `10.5` · `1000000`.
- Node names repeat across rows to chain flows: `Visits,Signups,400` then `Signups,Paid,90`.
- Field with a comma: wrap in double quotes `"Revenue, net",Profit,10`; a quote inside quotes is doubled `"He said ""hi""",B,3`.
- Spaces, `( )`, `:` and `-` are fine unquoted: `Sales (EU),Profit,10`.
- Blank lines and `%%` comment lines are allowed.

## Pitfalls
- ASCII only: `é`, `ü`, emoji or CJK fail even inside quotes. Write `Cafe`, not `Café`.
- No header row: `source,target,value` becomes a broken flow with no value.
- No thousands separators: `1,000` adds a 4th field and fails; `"1,000"` is read as `1`. Write `1000`.
- Value is a bare number: `$10` is read as empty → `10`.
- Never 2 or 4 fields per row: `A,B` and `A,B,10,x` fail.
- No `-->` arrows or indentation-based nesting; only CSV rows.

## Example
```mermaid
sankey

Salary,Budget,4000
Freelance,Budget,1200
Budget,Rent,1500
Budget,Food,600
Budget,Transport,300
Budget,Savings,1800
Budget,"Fun, travel",1000
Savings,Index funds,1200
Savings,Emergency fund,600
```
