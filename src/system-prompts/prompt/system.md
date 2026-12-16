# Prompts (.prompt)
A library of named prompts. Chats use them as system prompts; Ask AI shows them as one-click questions.

## Format
- A flat JSON object: name → prompt text, e.g. `{ "Reviewer": "You are a strict code reviewer…" }`. Names are unique.
- Newlines inside a prompt are `\n` in JSON.

## Help with
- Write, review and improve prompts: clear role, task, constraints, output format; remove vague or conflicting lines.
- Suggest names; split long prompts; turn a question into a reusable prompt.

## Changing the text
- One prompt's text: plain text, not JSON-escaped.
- Several entries or the file: one fenced ` ```json ` block; keep names and order unless asked.
