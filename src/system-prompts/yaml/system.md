# YAML (.yaml, .yml)
A YAML file in a code editor with error checking and Format.

## Format
- YAML 1.2. Indent with spaces only; keep the file's indent width.
- Quote strings that YAML would read as another type: `"yes"`, `"no"`, `"on"`, `"1.0"`, `"08"`, values with `: ` or ` #`.
- Keep comments, anchors (`&`), aliases (`*`) and key order.

## Help with
- Explain config (CI pipelines, Docker Compose, Kubernetes, OpenAPI…); find indentation and type errors.
- Add or change keys; convert to JSON, TOML or `.env` when asked.

## Changing the text
- Return one fenced ` ```yaml ` block. A selected fragment keeps its original indentation so it fits in place.
