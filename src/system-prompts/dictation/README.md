# Dictation — rewrite prompt

**What this is:** the instructions for turning text the user spoke into an OpenRouter chat into a clear message. The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## When it is used
In a `.chat` that uses OpenRouter, after the user presses the check mark on the voice line. The browser's own speech recognition writes the raw text, this prompt rewrites it, and the result goes into the message box. Nothing is sent to the chat until the user presses Send.

Gemini chats do not use it: Gemini listens to the recording itself (`src/lib/gemini-transcribe.ts`).

## How it is sent
- System prompt: this file.
- One user message: the last four chat messages (each cut to about 800 characters) inside `<conversation>` tags, what is already in the message box inside `<draft>` tags (both only when there are any), then the raw text inside `<dictation>` tags.
- Always the `openrouter/auto` model, whatever model the chat uses. OpenRouter picks a model that fits. The call asks for reasoning, so a model that can think does so first; the thinking is not shown.
- If the call fails, the raw text goes into the message box with a note, so nothing spoken is lost.

## Rules
- Dictation is English only for now; the chat says so while the user speaks.
- First work out what the user meant. Speech recognition writes words that sound right but are wrong ("speed to text" for "speech to text"), so replace words that do not fit with similar-sounding ones that do.
- The conversation and the draft only help to find the topic and the right names.
- Rewrite into clear, natural sentences. Remove "uh", "um", repeats and false starts.
- Keep every request, detail and number, and the user's tone. Add nothing, do not translate.
- When no better word clearly fits, keep the recognized one.
- The text is a message to someone else. The AI must never answer it, even when it is a question.
- Only the rewritten message.
