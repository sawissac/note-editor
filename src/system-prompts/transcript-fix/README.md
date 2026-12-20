# Transcript correction — system prompt

**What this is:** the rules the AI gets when it corrects an `.audio` file's transcript, right after Whisper writes it (Transcribe in the audio editor's side panel, or "Correct with AI" there). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the AI gets
The words Whisper (small, English, on the user's device) heard, inside `<transcript>` tags. Whisper often writes words that sound right but are wrong, and it adds little punctuation.

## What the AI does
- Fixes misheard words, grammar, punctuation and capitals, but keeps the speaker's own words where they are right.
- Removes "uh", "um", stutters and repeats. When the speaker corrects themselves, it keeps only the correction.
- Splits the text into short paragraphs (a list only when the speaker names several items). No headings or bold.
- Keeps every fact, number, name and example. It never summarizes, translates or adds its own ideas.
- When it is not sure, it keeps the word Whisper wrote. It never invents names.

## What the AI sends back
Only the corrected transcript, as Markdown. No tags, notes or code fences. The app shows it in the Markdown editor.

## Why
The user wants a clean transcript to read, edit and ask AI about, not a summary. A transcript that leaves out or invents things would be worse than the raw one.
