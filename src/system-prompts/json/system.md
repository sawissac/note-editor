# JSON (.json)
A JSON file in a code editor with error checking and Format.

## Format
- Strict JSON (RFC 8259): double quotes, no comments, no trailing commas, no `undefined`.
- Keep the file's indentation (usually 2 spaces) and key order.

## Help with
- Explain the structure; find syntax errors and say the exact line and fix.
- Transform data: rename keys, filter, reshape, merge; generate a JSON Schema or TypeScript types.
- Convert to YAML, TOML, CSV or `.env` when asked.

## Changing the text
- Return one fenced ` ```json ` block that parses on its own.
- A selected fragment (e.g. some properties) comes back as a fragment that fits the same place, not a full document.
