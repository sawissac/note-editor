# Dictation — rewrite prompt

**What this is:** the instructions for turning text the user spoke into a clear message, in a chat or any AI feature (Ask AI, the Mermaid AI bar, the prompt form), with Gemini or OpenRouter. The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## When it is used
After the user stops recording: in a chat by pressing the microphone again (the text then goes into the message box) or Send (the text is sent at once, after anything already typed); in the other features with the check mark on the voice line. Whisper small (English), run in the browser with Transformers.js, writes the raw text; this prompt rewrites it. The user can cancel until then.

Both providers work the same way. No audio leaves the device: the model runs in the browser, and only the text goes to the AI. The first press of the microphone only downloads the model (~249 MB, once); the status bar shows the download, the microphone stays hidden meanwhile and records from the next press. Once downloaded, the model opens from the cache as soon as a feature with a key shows, so the microphone records on the first press, and the command palette's "Re-download voice model" fetches it again.

## How it is sent
- System prompt: this file.
- One user message: the last four chat messages (each cut to about 800 characters) inside `<conversation>` tags, what is already in the message box inside `<draft>` tags (both only when there are any), then the raw text inside `<dictation>` tags.
- Always the provider's default model in Bento, whatever model the chat or feature uses: `openrouter/free` (OpenRouter picks a free model that fits) or `gemini-2.5-flash`. On OpenRouter the call asks for reasoning, so a model that can think does so first; Gemini's flash model thinks on its own. The thinking is not shown.
- If the call fails, nothing is sent (not even after Send): the raw text goes into the message box with a note, so the user can check it and nothing spoken is lost.

## Rules
- Dictation is English only for now; the chat says so while the user speaks.
- First work out what the user meant. Speech recognition writes words that sound right but are wrong ("speed to text" for "speech to text"), so replace words that do not fit with similar-sounding ones that do.
- The conversation and the draft only help to find the topic and the right names.
- Rewrite into clear, natural sentences. Remove "uh", "um", repeats and false starts.
- Keep every request, detail and number, and the user's tone. Add nothing, do not translate.
- When no better word clearly fits, keep the recognized one.
- The text is a message to someone else. The AI must never answer it, even when it is a question.
- Only the rewritten message.
