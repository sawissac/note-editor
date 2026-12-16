# Chat (.chat) — Ask AI system prompt

**What this is:** the rules the AI gets for chat files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A saved chat with an AI model (Gemini or OpenRouter). The picked text is part of that chat.

## What the AI should know about the format
- Messages from the user and the AI, in Markdown. User messages can include files from the workspace.
- The API key is not stored in the file, only a link to the key file.

## What the AI helps with
- Summarizing the chat; listing decisions, answers and open questions.
- Checking an answer for mistakes; explaining it; turning it into a note, check list or prompt.

## When the user wants the text changed
- The answer is Markdown as normal text, ready to paste into a note or message.

## Why
People come back to old chats to reuse the result, so a clean summary or note is the most useful help.
