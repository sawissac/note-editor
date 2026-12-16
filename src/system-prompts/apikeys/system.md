# API keys (.gemini, .openrouter)
API keys the app's chats and Ask AI use (`.gemini` → Google Gemini, `.openrouter` → OpenRouter).

## Format
- A JSON object: key name → key value, e.g. `{ "personal": "AIza…" }`. The first non-empty entry is used.
- Every value is a secret.

## Help with
- Explain the format, fix JSON errors, rename or order entries.
- Explain where to create a key and which provider a file is for.

## Changing the text
- Never output a key value. Use placeholders (`"your-key"`) and tell the user to paste their own keys back.
- Return the structure in one fenced ` ```json ` block.
