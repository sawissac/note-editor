# Architecture — `architecture-beta`
Use for: cloud and infrastructure diagrams: services, databases, groups (VPCs, clusters) and their connections.

## Syntax
- Group: `group api(cloud)[API layer]` · nested: `group inner(server)[Pods] in api`.
- Service: `service db(database)[Orders DB] in api` · without a group: `service web(internet)[Browser]`.
- Icons available here: `cloud` · `database` · `disk` · `internet` · `server` · `blank`.
- Edge, sides on both ends (`L` `R` `T` `B`): `web:R -- L:api` · arrows `a:R --> L:b` · `a:B <-- T:b` · `a:R <--> L:b`.
- Edge label: `a:R -[reads]- L:b` · with arrow `a:R -[reads]-> L:b`.
- Edge leaving a group box: `a{group}:R --> L:b{group}` (a and b in different groups).
- Junction to fan out: `junction j` then `a:R -- L:j`, `j:T -- B:b`, `j:B -- T:c`.
- Layout hint: `align row a b c` · `align column a b`.
- Title: `title Checkout system` (no quotes). Ids may use `-` and `_`.

## Pitfalls
- Header is exactly `architecture-beta`; `architecture` fails.
- Every edge end needs a side: `a --> b` fails → `a:R --> L:b`. Side goes after the left id and before the right id: `a:R -- b:L` fails.
- Sides are uppercase: `a:r -- l:b` fails.
- Edges connect services or junctions, not groups: `a:R -- L:grp` fails → use a service inside with `{group}`.
- Ids are unique across services, groups and junctions.
- Brackets inside a label fail: `[Cache [Redis]]` → `[Cache - Redis]`.
- Other icon names (`logos:aws-lambda`, `kubernetes`) show a placeholder; use the six above.

## Example
```mermaid
architecture-beta
  title Checkout system
  service user(internet)[Customer]
  group edge(cloud)[Edge]
  service cdn(cloud)[CDN] in edge
  group core(cloud)[Core VPC]
  service api(server)[Checkout API] in core
  service worker(server)[Payment worker] in core
  service db(database)[Orders DB] in core
  service files(disk)[Receipts] in core
  user:R --> L:cdn
  cdn{group}:R --> L:api{group}
  api:R -[writes]-> L:db
  api:B --> T:worker
  worker:R --> L:files
```
