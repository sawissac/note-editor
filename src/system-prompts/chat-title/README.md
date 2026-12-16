# Chat title — naming prompt

**What this is:** the instructions for naming a `.chat` file. The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## When it is used
After the first reply in a chat whose file still has a generic name (`chat.chat`, `untitled.chat`, `new chat (2).chat`…). The chat then shows "Name this chat …? Rename". Nothing is renamed until the user presses Rename.

## How it is sent
- System prompt: this file.
- One user message: the first question (cut to about 600 characters) and the start of the answer (about 400 characters).
- The provider's default (fast) model. The answer is a few words, so the call is very cheap.

## Rules
- 2 to 5 words, like a file name a person would choose.
- Same language as the question, sentence case, no quotes, emoji or full stop.
- Only the name.
