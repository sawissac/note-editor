# Use case — `usecase-beta`
Use for: UML use case diagrams — actors, their goals, system boundaries.
Direction: own line after the header, `direction LR` (default), `TB`, `TD`, `BT`, `RL`.

## Syntax
- Actor: `actor customer` · `actor cust(Shop customer)` · `actor admin, clerk`.
- Use case: `login(Log in)` ellipse · `pay[Pay by card]` rectangle · a bare id in a relation makes an ellipse.
- Boundary: `systemBoundary shop(Online shop)` … `end`; inside, only declarations: `login(Log in)`, `actor bot`. Folder look: `systemBoundary shop(Shop) @{ type: package }`.
- Relation: `a --> b` · `a -- b` plain · `a --o b` · `a --x b` · `a ---> b` longer.
- Label: `c -- places --> order` · `c -- "pays (card)" --> pay`.
- Include / extend: `checkout ..> : include pay` · `coupon ..> : extend checkout`. Generalization: `admin --|> user`.
- Note: `note for customer Pays monthly`.
- Actor look: `actor bank(Bank) @{ type: hollow }` (`normal`, `hollow`, `awesome`).
- Style: `classDef hot fill:…` + `class pay hot` or `login(Log in):::hot` · `style c stroke:…`.

## Pitfalls
- An id never declared with `actor` becomes a use case: write `actor customer` before `customer --> login`.
- No relations inside `systemBoundary … end`: write them after `end`. No nested boundaries; an element sits in one.
- Flowchart forms fail: `-->|text|`, `a --> b --> c`, `a --> b & c`.
- `include`/`extend` join use cases only; `--|>` joins two actors or two use cases.
- Label an id once; a different second label errors.
- Not PlantUML: no `usecase`, `rectangle`, `package`, `title`, `left to right direction`.

## Example
```mermaid
usecase-beta
  direction LR
  actor customer(Customer)
  actor bank(Payment gateway) @{ type: hollow }
  systemBoundary shop(Online shop)
    browse(Browse catalog)
    checkout(Check out)
    pay(Pay by card)
    coupon(Apply coupon)
  end
  customer --> browse
  customer --> checkout
  checkout ..> : include pay
  coupon ..> : extend checkout
  pay -- charges --> bank
```
