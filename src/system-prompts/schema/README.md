# JSON Schema (.schema) — Ask AI system prompt

**What this is:** the rules the AI gets for JSON Schema files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A JSON Schema that describes what valid JSON data looks like. The user can build it visually or edit the raw JSON.

## What the AI should know about the format
- Standard JSON Schema. The top level must be an object: `{ "type": "object", "properties": { … } }`.
- Normal keywords like `type`, `properties`, `required`, `items`, `enum` and `description`. Keys such as `$schema` and `title` stay.

## What the AI helps with
- Explaining the schema and finding mistakes, for example a required key that is not defined.
- Making a schema from example data or a description; adding descriptions and limits.
- Writing good and bad example data; converting to TypeScript types or Zod.

## When the user wants the text changed
- The schema comes back in one `json` code block, with an object at the top.

## Why
The visual builder only opens schemas with an object at the top level.
