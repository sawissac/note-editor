# JSON Schema (.schema)
A JSON Schema edited in a visual builder, with a raw editor.

## Format
- JSON Schema. The root must be an object schema: `{ "type": "object", "properties": { … } }`.
- Use `type`, `properties`, `required`, `items`, `enum`, `format`, `description`, `minimum` / `maxLength`…; keep unknown root keys (`$schema`, `$id`, `title`).

## Help with
- Explain the schema; find mistakes (required keys not in properties, wrong types).
- Create a schema from example JSON or a description; add descriptions and constraints.
- Write valid and invalid example data; convert to TypeScript types or Zod.

## Changing the text
- Return the schema in one fenced ` ```json ` block with an object root.
