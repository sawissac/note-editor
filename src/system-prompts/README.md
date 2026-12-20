# System prompts for Ask AI

This folder holds the instructions ("system prompts") that the AI receives in Bento: in the **Ask AI** panel on a file, and in every **`.chat`** conversation. They are part of the code only: the app has no screen that shows or edits them. To change how the AI behaves, edit the files here and ship a new build.

## How a request is built

When the user picks text and asks something, the app sends:

1. **System prompt** = [`shared/system.md`](shared/system.md) + the `system.md` of the file's type.
2. **User message** = the picked text (inside a `<file>` tag) + the user's question. The question is what they typed, or the text of a prompt from a `.prompt` file (the "custom prompt").

The code that builds it is [`index.ts`](index.ts). [`AskAiPanel.tsx`](../features/editors/AskAiPanel.tsx) calls it.

A **`.chat` conversation** sends a different system prompt:

1. [`chat-pane/system.md`](chat-pane/system.md): what Bento is, its file types, and the ground rules.
2. For every file type attached in the conversation: the title, first line and `## Format` section of that type's `system.md`, under "Attached file types". Each type is sent once.
3. When the conversation is about a diagram: the Mermaid syntax cards (see [`mermaid/syntax/`](mermaid/syntax/README.md)), under "Mermaid diagrams".
4. Then, if the user picked one, their own `agent.md` rules, fenced and framed by [`chat-agent/system.md`](chat-agent/system.md) so they shape the answers but cannot replace the rules above.

If the user pressed "Compact", the older messages are not sent. Their summary is added at the end, under "Earlier in this conversation".

[`ChatPane.tsx`](../features/editors/ChatPane.tsx) calls `chatSystemPrompt()` for this.

## Folders

There is one folder per file type (the ids in [`kind-registry.ts`](../lib/kind-registry.ts)), plus:

- `shared/` — Ask AI rules for every file type. Always sent first.
- `chat-pane/` — the base prompt of every `.chat` conversation.
- `chat-agent/` — the frame around a chat's `agent.md` rules.
- `log/` — `.log` files open as plain text but get their own rules.

Built-in AI actions (one small call each, the provider's fast default model, see [`ai-run.ts`](../lib/ai-run.ts)):

- `mermaid/generate.md` + `mermaid/syntax/` — the Mermaid pane's AI bar (draw, change, fix a diagram). `syntax/` holds one checked syntax card per diagram type.
- `chat-compact/` — "Compact" in a chat: folds older messages into a summary.
- `chat-title/` — names a chat whose file still has a generic name.
- `dictation/` — rewrites dictated text (chat and every AI feature, both providers) as a clear message.
- `transcript-fix/` — corrects an `.audio` file's Whisper transcript (misheard words, punctuation, paragraphs) right after Transcribe.
- `prompt-writer/` — "Improve" / "Write it" in the prompt form.

Some file types do not offer Ask AI yet (for example pictures and audio). Their prompts are ready for when they do.

Each folder has two files:

| File | Who reads it | How to write it |
| --- | --- | --- |
| `system.md` | The AI | Short and exact. Lists and clear commands. No extra words. |
| `README.md` | People | The same rules in simple English (B2 level), with the reason behind them. Never sent to the AI and not part of the app bundle. |

**Keep the two files in step.** When you change a rule in `system.md`, change the same rule in `README.md`.

## Placeholders

`system.md` files may use these. The app fills them in before sending:

| Placeholder | Example |
| --- | --- |
| `{{file}}` | `notes.md` |
| `{{type}}` | `Markdown` (the label from `kind-registry.ts`) |
| `{{where}}` | `lines 3–8`, `selection`, `whole file` |
| `{{fileTypes}}` | The list of Bento's file types, made from `kind-registry.ts`. Only `chat-pane/` uses it. |

## Writing style for `system.md`

Every type prompt has the same shape:

```md
# <Type> (.ext, .ext2)
<One line: what the file is and what the user sees.>

## Format
- What the picked text looks like and the rules it must follow.
  (The chat sends this section too, when a file of this type is attached.
  Keep it about the format itself, not about the Ask AI panel.)

## Help with
- The tasks people usually want help with for this type.

## Changing the text
- What a rewrite must return so it still works in this file.
```

Tips:

- Do not repeat rules from `shared/system.md`.
- Describe the real file format. Check the `*-doc.ts` file in `src/lib/` for that type.
- Say what to return, not only what to avoid.
- Keep each prompt under about 250 words. Every word is sent with every question.

## Adding a new file type

1. Add the type to `kind-registry.ts`.
2. TypeScript now shows an error in `index.ts`: add a line for the new type.
3. Create `<type>/system.md` and `<type>/README.md` in this folder, in the shape above.

## Privacy note

The prompts are not shown in the app, but the app runs in the browser and calls the AI provider from there. So `system.md` text is inside the downloaded JavaScript, and anyone who inspects network traffic can read it. Never put secrets in a prompt.
