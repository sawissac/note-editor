# Packet — `packet` (also `packet-beta`)
Use for: bit layouts of network packets, file headers, registers, binary formats.
Rows are 32 bits wide; a long field wraps to the next row.

## Syntax
- Title: `title TCP header` (no quotes).
- Field by bit range: `0-15: "Source port"` · single bit: `16: "URG"`.
- Field by size, placed right after the previous one: `+16: "Source port"` · `+1: "ACK"`.
- Absolute and `+n` fields can be mixed.
- Labels are quoted: `"…"` or `'…'`; `( ) , :` inside quotes are fine.

## Pitfalls
- Fields must be contiguous from bit 0: no gaps, no overlaps. After `0-15` the next starts at `16`. `20-31` after `0-15` fails ("not contiguous"); fill gaps with `16-19: "Reserved"`.
- Ranges are inclusive and ascending: `0-7` is 8 bits; `15-0` fails.
- `+0` fails; minimum size is `+1`.
- Labels must be quoted: `0-15: Source Port` fails → `0-15: "Source Port"`.
- Don't quote the title: `title "TCP"` shows the quote marks.
- Prefer `+n` when sizes are known; it removes off-by-one range errors.

## Example
```mermaid
packet
  title TCP header
  +16: "Source port"
  +16: "Destination port"
  +32: "Sequence number"
  +32: "Acknowledgment number"
  +4: "Data offset"
  +6: "Reserved"
  +1: "URG"
  +1: "ACK"
  +1: "PSH"
  +1: "RST"
  +1: "SYN"
  +1: "FIN"
  +16: "Window"
  +16: "Checksum"
  +16: "Urgent pointer"
```
