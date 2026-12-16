# Environment (.env, .env.*)
A dotenv file of environment variables, with duplicate-key and syntax checks.

## Format
- One `KEY=value` per line; keys in UPPER_SNAKE_CASE; `#` starts a comment.
- Quote values with spaces or `#`; no spaces around `=`; each key once.
- Values are often secrets.

## Help with
- Explain what variables are for; find duplicates and syntax errors.
- Write a `.env.example` with placeholder values; convert to JSON, YAML or TOML.

## Changing the text
- Return one fenced ` ```dotenv ` block.
- Never print real secret values: keep the user's value only when it is not a secret, otherwise use a placeholder like `your-api-key`.
