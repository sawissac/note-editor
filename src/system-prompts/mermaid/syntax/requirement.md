# Requirement — `requirementDiagram`
Use for: requirements, the elements that satisfy or verify them, and traceability links.
Direction: `direction LR` (or `TB`, `BT`, `RL`) on its own line.

## Syntax
- Requirement block, one field per line:
  `requirement login_req {` · `id: 1` · `text: "Users sign in with email"` · `risk: high` · `verifymethod: test` · `}`.
- Kinds: `requirement` · `functionalRequirement` · `interfaceRequirement` · `performanceRequirement` · `physicalRequirement` · `designConstraint`.
- `risk:` `low` · `medium` · `high`. `verifymethod:` `analysis` · `inspection` · `test` · `demonstration`.
- Element: `element login_page {` · `type: "web page"` · `docref: "docs/login.md"` · `}`.
- Relation `source - type -> target`: `login_page - satisfies -> login_req`. Reverse form: `login_req <- verifies - test_suite`.
- Relation types: `contains` · `copies` · `derives` · `satisfies` · `verifies` · `refines` · `traces`.
- Style: `classDef hot fill:#fee2e2,stroke:#dc2626,color:#450a0a` then `class login_req hot`; one node `style login_req stroke-width:2px`.

## Pitfalls
- Header is `requirementDiagram`; `requirement` alone as line 1 fails.
- Quote `text:` when it has `:` (`text: rule: x` fails): `text: "Rule: must log in"`.
- `id:` with `-` fails (`id: REQ-001`): write `id: "REQ-001"`, `id: REQ_001` or `id: 1.2`.
- Names with `-` fail (`login-req`): use `login_req` or quote it, `requirement "Login (v2)" {`, then use the quoted name in relations.
- Only the listed risk, verifymethod and relation words exist: `risk: critical`, `verifymethod: review`, `- implements ->` and plain `-->` fail.
- Each `{` block spans lines; `requirement a { id: 1 }` on one line fails.

## Example
```mermaid
requirementDiagram
  direction LR
  requirement login_req {
    id: "REQ-001"
    text: "Users sign in with email and password"
    risk: high
    verifymethod: test
  }
  functionalRequirement reset_req {
    id: "REQ-002"
    text: "Password reset by email link"
    risk: medium
    verifymethod: demonstration
  }
  element auth_service {
    type: "service"
  }
  element e2e_tests {
    type: "test suite"
  }
  login_req - contains -> reset_req
  auth_service - satisfies -> login_req
  e2e_tests - verifies -> login_req
```
