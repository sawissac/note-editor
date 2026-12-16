# Class — `classDiagram` (also `classDiagram-v2`)
Use for: OOP classes, interfaces, domain models and how they relate.
Direction: `direction LR` (or `TB`, `BT`, `RL`) on its own line.

## Syntax
- Class with body: `class Order {` then one member per line, then `}`. Empty: `class Order`.
- Members: `+String name` field · `+total() decimal` method · `+find(id: int) User`. Visibility `+` public · `-` private · `#` protected · `~` package. Suffix `$` static (`+count()$ int`), `*` abstract (`+draw()* void`).
- One-line member: `Order : +int qty`.
- Generics with `~`: `class Box~T~` · `+List~String~ tags` · `+Map~String, int~ counts`.
- Annotation: `<<interface>>` (`<<abstract>>`, `<<enumeration>>`, `<<service>>`) as the first body line, or `<<interface>> Shape`.
- Display label: `class Svc["Auth Service (v2)"]`.
- Relations `A <|-- B`: `<|--` inheritance · `*--` composition · `o--` aggregation · `-->` association · `--` link · `..>` dependency · `..|>` realization · `..` dashed · `()--` lollipop.
- Label and cardinality: `Customer "1" --> "*" Order : places`.
- Groups: `namespace Shop {` classes `}`. Notes: `note for Order "text"` · `note "text"`.
- Style: `classDef warn fill:#fee2e2,stroke:#dc2626,color:#450a0a` then `class Order:::warn` or `cssClass "Order" warn`.

## Pitfalls
- Generics never use `<>`: `class List<T>` fails, write `class List~T~`.
- Class ids are letters, digits, `_`: `my-class --> B` fails; use `my_class` plus a `["label"]`.
- Relation label after `:` is raw text: no quotes (they show), no `:` or `;` (fail).
- Cardinality needs quotes on each side: `A "1" --> "0..*" B`.
- `{` must sit on the `class` line (`class A {`); on the next line it fails.

## Example
```mermaid
classDiagram
  direction LR
  class Shape {
    <<interface>>
    +area() double
  }
  class Circle {
    -double radius
    +area() double
  }
  class Canvas {
    +List~Shape~ shapes
    +add(s: Shape) void
    +count()$ int
  }
  Shape <|.. Circle
  Canvas "1" o-- "*" Shape : holds
  note for Canvas "Renders all shapes"
```
