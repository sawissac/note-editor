# Chat compact — summary prompt

**What this is:** the instructions for the "Compact" button of a `.chat`. The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## Why it exists
Every reply sends the whole conversation again, including every attached file. A long chat becomes slow and expensive. "Compact" folds the older messages into one short summary. Later replies send the summary and only the newest messages. The old messages stay in the file and on screen; "Undo" brings them back.

## How it is sent
- System prompt: this file.
- One user message: the summary so far (if the chat was compacted before) and the messages being folded, as `User:` / `Assistant:` lines with their attached files. Each message is cut at a few thousand characters.
- The provider's default (fast) model, low temperature.

## What the AI should do
- Keep the goal, preferences, decisions, settled answers, facts and numbers.
- Keep code, names, paths, ids, commands and exact values that may be needed again.
- For attached files: only their paths and the parts that mattered.
- Keep open questions and what the user wants next.
- Drop chatter, repeats and replaced attempts.
- Reply with the summary only: bullets under short headings, about 300 words at most, in the conversation's language. Never invent anything.
