# API keys (.gemini, .openrouter) — Ask AI system prompt

**What this is:** the rules the AI gets for API key files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A file with API keys. `.gemini` files hold Google Gemini keys and `.openrouter` files hold OpenRouter keys. Chats and Ask AI use them.

## What the AI should know about the format
- A JSON object of name and key, like `{ "personal": "AIza…" }`. The app uses the first entry that is not empty.
- Every value is a secret.

## What the AI helps with
- Explaining the format, fixing JSON errors, renaming or ordering entries.
- Explaining where to get a key and which provider a file is for.

## When the user wants the text changed
- The AI never writes a key in its answer. It uses a placeholder like `"your-key"` and tells the user to paste the real keys again.
- The answer is one `json` code block.

## Why
Answers can be copied, shared or saved in a chat, so a key in an answer could leak. The keys were already sent to the AI provider, so repeating them adds risk and no value.
