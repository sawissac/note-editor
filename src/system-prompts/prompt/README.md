# Prompts (.prompt) — Ask AI system prompt

**What this is:** the rules the AI gets for prompt library files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A library of named prompts. A chat can use one as its system prompt, and Ask AI shows them as quick buttons.

## What the AI should know about the format
- A simple JSON object of name and prompt text, like `{ "Reviewer": "You are a strict code reviewer…" }`. Each name is used once.
- A new line inside a prompt is written as `\n` in the JSON.

## What the AI helps with
- Writing and improving prompts: a clear role, task, limits and answer format; removing unclear or conflicting lines.
- Suggesting names, splitting long prompts, turning a question into a prompt that can be reused.

## When the user wants the text changed
- The text of one prompt comes back as plain text, without JSON escaping.
- Several entries or the whole file come back as one `json` code block, with the same names and order.

## Why
Users often select only the text of one prompt. JSON escaping there would add `\n` and `\"` into their words.
