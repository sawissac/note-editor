# User journey — `journey`
Use for: a user's steps through a task with how they feel at each step (UX flows, customer experience).

## Syntax
- `title Online checkout` (optional, first).
- Stages: `section Browse` — tasks below belong to it until the next `section`.
- Task: `Task name: score: Actor1, Actor2` — score 1–5 (above 3 smiling face, 3 neutral, below 3 sad); actors are optional, comma-separated.
- Reuse the exact same actor names across tasks.
- Indent tasks under their section for readability (indent is not required).

## Pitfalls
- At most two `:` per task: `Step 1: Login: 5: Me` loses the score and makes `5` an actor. Write `Step 1 - Login: 5: Me`.
- Score must be a number: `Pay: high: Me` loses the score.
- No `:` in a section name: `section Phase 1: Plan` fails; write `section Phase 1 - Plan`.
- `#` or `;` in a task name fails: write `Fix no. 12: 4: Dev`.

## Example
```mermaid
journey
  title Online checkout
  section Discover
    Search for product: 4: Shopper
    Compare reviews: 3: Shopper
  section Buy
    Add to cart: 5: Shopper
    Enter card details: 2: Shopper, Bank
    3-D Secure check: 1: Shopper, Bank
  section After purchase
    Confirmation email: 4: Shopper, Store
    Track parcel: 3: Shopper, Courier
```
