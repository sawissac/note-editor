# Cynefin — `cynefin-beta`
Use for: sorting problems, situations or practices into the five Cynefin decision domains.
Layout is fixed: four quadrants with `confusion` as the centre ellipse.

## Syntax
- Header: `cynefin-beta` alone on line 1. Then optional `title Text`, `accTitle: …`, `accDescr: …`.
- Domain block: a domain keyword on its own line, then one quoted item per line below it:
  `complex` · `complicated` · `clear` · `chaotic` · `confusion` (exactly these five, lowercase).
- Item: `"Probe, sense, respond"` or `'single quotes'`. Several on one line also work: `clear "A" "B"`.
- Transition arrow between domains: `complex --> complicated` · with label `chaotic --> complex : "Stabilise"`.
- Indentation is cosmetic; list a domain only if it has items.

## Pitfalls
- Items must be quoted: `"Run experiments"`, never `Run experiments`.
- Only the five domain names exist: no `simple`, `disorder`, `obvious`, no capitals (`Complex`), no trailing colon (`complex:`). Put disorder items under `confusion`.
- Arrow is `-->` only (`->` fails), and both ends must be domain names, not items.
- Transition label must be quoted after ` : `: `clear --> chaotic : "Complacency"`.
- Write each domain once: a repeated `complex` block replaces the earlier one's items.
- A self-loop (`clear --> clear`) is dropped.
- `confusion` shows at most 3 items (rest becomes "+N more"): keep it short.

## Example
```mermaid
cynefin-beta
  title Incident response playbook
  complex
    "New customer churn pattern"
    "Probe with small experiments"
  complicated
    "Database latency spike"
    "Ask the on-call DBA"
  clear
    "Password reset requests"
    "Follow the runbook"
  chaotic
    "Full site outage"
    "Act first: fail over"
  confusion
    "Unclassified alerts"
  chaotic --> complex : "Stabilise"
  complex --> complicated : "Pattern found"
  clear --> chaotic : "Complacency"
```
