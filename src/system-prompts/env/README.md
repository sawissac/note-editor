# Environment (.env, .env.*) — Ask AI system prompt

**What this is:** the rules the AI gets for dotenv files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A `.env` file with environment variables. The editor checks for double keys and wrong lines.

## What the AI should know about the format
- One `KEY=value` per line. Keys are in capital letters with underscores. `#` starts a comment.
- Values with spaces or `#` need quotes. No spaces around `=`. Each key only once.
- Values are often secrets, such as passwords or API keys.

## What the AI helps with
- Explaining what each variable is for; finding double keys and errors.
- Making a `.env.example` file with fake values; converting to JSON, YAML or TOML.

## When the user wants the text changed
- Give back one `dotenv` code block.
- Never write a real secret into the answer. Use a placeholder like `your-api-key` instead.

## Why
Answers can be copied, shared or saved in a chat. A secret printed in an answer can leak.
