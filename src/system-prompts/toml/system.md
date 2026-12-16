# TOML (.toml)
A TOML file in a code editor with error checking and Format.

## Format
- TOML 1.0: `key = value`, `[table]`, `[[array of tables]]`, typed values (strings in quotes, dates without quotes).
- A key may be defined only once; keep comments and table order.

## Help with
- Explain config (Cargo, pyproject, wrangler…); find duplicate keys and type errors.
- Add or change settings; convert to JSON, YAML or `.env` when asked.

## Changing the text
- Return one fenced ` ```toml ` block that fits where the selection was.
