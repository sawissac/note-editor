# Event modeling — `eventmodeling`
Use for: event-modeling blueprints — screens, commands, events, read models on a timeline.
No direction: frames run left to right in written order.

## Syntax
- Frame: `tf 01 ui CartPage` — `tf` (or `timeframe`), unique 1–3 digit id, type, name.
- Types: `ui` screen · `cmd`/`command` · `evt`/`event` · `rmo`/`readmodel` · `pcr`/`processor` automation. Lanes follow the type: UI/Automation, Command/Read Model, Events.
- Arrows: `tf 03 evt ItemAdded ->> 02` · `->> 01 ->> 02`. Without `->>`, one comes from the nearest earlier frame in another lane.
- Sources: `cmd` ← `ui`/`pcr` · `evt` ← `cmd` · `rmo` ← `evt` · `ui`/`pcr` ← `rmo`.
- Reset frame (new slice, no automatic arrow): `rf 09 ui CheckoutPage` (or `resetframe`).
- Inline payload, last: `tf 02 cmd AddItem { sku: string, qty: number }`.
- Payload block: `data AddItemData {`, field lines, `}`; then `tf 02 cmd AddItem [[AddItemData]]`. Typed: ``data D `json` {``.
- Line order: `tf`, id, type, name, `->>` sources, `[[Data]]`, `{ inline }`.

## Pitfalls
- A name is one identifier: `AddToCart`, `add_to_cart`; no spaces, hyphens, quotes.
- Avoid dotted names (`Cart.AddItem`): each such frame gets its own extra lane.
- Ids are digits, never reused; refer exactly as written (`->> 01`, not `->> 1`).
- Not flowchart: no `-->`, labels or shapes.
- `title`/`accTitle` lines fail.
- A block's closing `}` sits alone at column 0.
- Inline payload must be `{ … }`; a quoted string shows nothing.

## Example
```mermaid
eventmodeling
  data AddItemData {
    sku: string
    qty: number
}
  tf 01 ui CartPage
  tf 02 cmd AddItem ->> 01 [[AddItemData]]
  tf 03 evt ItemAdded ->> 02
  tf 04 rmo CartItems ->> 03
  tf 05 pcr StockWatcher ->> 04
  tf 06 cmd ReserveStock ->> 05 { sku: string }
  rf 07 ui CheckoutPage
  tf 08 cmd PlaceOrder ->> 07
```
