# Prompt writer — "Improve" / "Write it" in the prompt form

**What this is:** the instructions for the AI button in the form that writes a `.prompt` entry (the pencil on a prompt chip in a chat or in Ask AI). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## When it is used
- **Improve**: the prompt has text. The AI returns a clearer and usually shorter version. The form shows the size before and after, and "Undo" brings the old text back. Nothing is saved until the user presses Save.
- **Write it**: the text is empty but the prompt has a name (for example "SQL tutor"). The AI writes a first version from the name.

## How it is sent
- System prompt: this file.
- One user message: the name and the current text.
- The provider's default (fast) model, low temperature.

## What makes a good prompt (what the AI follows)
- A one-line role first. Then the task, rules and output format as short lines.
- Clear instructions that can be checked. Say what to do, not only what not to do.
- No filler or repeated rules.
- When improving: keep every intent, rule, name and example; never add new requirements; keep the language.
- When writing from a name: a short, general prompt of about 60–120 words.
- Reply with only the prompt text.

## Why
A system prompt is sent with every message of every chat that uses it. A shorter, clearer prompt makes every reply cheaper and more predictable.
