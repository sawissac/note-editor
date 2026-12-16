# Entity relationship — `erDiagram`
Use for: database schemas, tables, keys and relationships.
Direction: `direction LR` (or `TB`, `BT`, `RL`) on its own line.

## Syntax
- Relationship: `CUSTOMER ||--o{ ORDER : "places"` = left side, line, right side, `:` label.
- Ends (left form · right form): `|o` · `o|` zero or one · `||` · `||` exactly one · `}o` · `o{` zero or more · `}|` · `|{` one or more.
- Line: `--` identifying (solid) · `..` non-identifying (dashed): `PRODUCT |o..o{ LINE_ITEM : "listed in"`.
- Attributes: `ORDER {` then one `type name` per line, then `}`. Keys after the name: `PK`, `FK`, `UK`, combined `PK, FK`. Comment last: `string email UK "login email"`.
- Types are one word: `string`, `int`, `varchar(255)`, `string[]`.
- Display label (own line, not inside a relationship): `CUST["Customer account"]`, then use `CUST`.
- Group: `subgraph billing ["Billing"]` … `end`.
- Style: `classDef hot fill:#fee2e2,stroke:#dc2626,color:#450a0a` then `class ORDER hot` or `ORDER:::hot`.

## Pitfalls
- Always quote the label: `: "places order"`. Unquoted, `places order` keeps only "places", and words like `one`, `many`, `to` fail.
- A label is required: `A ||--o{ B` fails; use `: ""` for none.
- Only the ends above exist: no `>`, `<` or `-->`. `A ||--|< B` fails; write `A ||--|{ B`.
- Entity names with spaces break silently (`Line Item` becomes `Item`): use `LINE_ITEM` or `"Line Item"`.
- Each attribute line is `type name`, never `name: type` or a bare name; one attribute per line.
- `CUST["…"] ||--o{ ORD` fails: declare the label on its own line first.

## Example
```mermaid
erDiagram
  direction LR
  CUSTOMER ||--o{ ORDER : "places"
  ORDER ||--|{ LINE_ITEM : "contains"
  PRODUCT ||--o{ LINE_ITEM : "listed in"
  CUSTOMER {
    int id PK
    string email UK "login email"
  }
  ORDER {
    int id PK
    int customer_id FK
    date created_at
  }
  LINE_ITEM {
    int order_id PK, FK
    int qty
  }
```
