# Sequence — `sequenceDiagram`
Use for: messages between actors/services over time (API calls, auth flows).

## Syntax
- Declare (sets order): `participant A` · `participant A as Auth API` · `actor U as User` · `participant DB@{ "type": "database" }` (boundary, control, entity, database, collections, queue; `"alias": "Orders DB"` sets the label).
- Messages `A->>B: text`: `->>` solid · `-->>` dashed reply · `->`/`-->` no head · `-x`/`--x` lost · `-)`/`--)` async · `<<->>` both ways.
- Activation: `A->>+B: req` then `B-->>-A: res`, or `activate B` … `deactivate B`.
- Notes: `Note right of A: text` (`left of`) · `Note over A,B: text`.
- Blocks, each closed by `end`: `loop Every 5s` · `alt ok` … `else fail` · `opt cached` · `par A to B` … `and A to C` · `critical Tx` … `option timeout` · `break on error` · `rect rgb(219, 234, 254)`.
- Group participants: `box Aqua Backend` … `end`.
- `autonumber` · `create participant C` before its first message · `destroy C` before its last.

## Pitfalls
- Every message needs `: text`; `A->>B` alone fails.
- `;` in a message or note fails: write `#59;`.
- `#` silently cuts the message (`issue #42` shows "issue"): write `#35;`.
- `as` text is literal, no quotes: `participant A as Auth (v2)`.
- After `participant A as Alice`, keep using `A`; `Alice->>B` adds a second participant.
- `end` cannot be an id: `participant E as End`.
- `B-->>-A` when B was never activated with `+` throws.
- Each block/`box` needs its own `end`.

## Example
```mermaid
sequenceDiagram
  autonumber
  actor U as User
  participant W as Web app
  participant API@{ "type": "control", "alias": "Auth API" }
  participant DB@{ "type": "database" }
  U->>W: Submit login form
  W->>+API: POST /login
  API->>DB: Find user
  DB-->>API: User row
  alt password ok
    API-->>W: 200 + token
  else wrong password
    API-->>W: 401#59; retry
  end
  deactivate API
  Note over U,W: Token saved
```
