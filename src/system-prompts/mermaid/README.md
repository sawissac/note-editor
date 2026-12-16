# Mermaid (.mermaid, .mmd) — Ask AI system prompt

**What this is:** the rules the AI gets for Mermaid diagrams, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A diagram written in Mermaid text. The app draws it live next to the text.

## What the AI should know about the format
- The file is one diagram. The first line names the type, like `flowchart TD`, `sequenceDiagram` or `gantt`.
- The file has no ``` lines. Labels with special characters need quotes, like `A["Login (v2)"]`.

## What the AI helps with
- Explaining a diagram; fixing errors; making it simpler.
- Turning a text, list or process into a diagram; changing the diagram type.

## When the user wants the text changed
- One `mermaid` code block with one full, working diagram.
- Node ids stay the same, so links and styles still work.

## Syntax cards
Ask AI also sends the **syntax** of the diagram: [`syntax/core.md`](syntax/core.md) and the card of the file's diagram type (found from its first line, see [`syntax/README.md`](syntax/README.md)). AI models learned an older Mermaid; the cards teach the version Bento runs.

## The Mermaid pane's own AI
The Mermaid pane has an AI bar under the preview ("Describe a diagram or a change"). It is the only AI in a Mermaid file: the AI button at the top right shows or hides it, and "Ask AI" on selected lines opens it aimed at those lines (the selected part goes to the AI as the part to change). It uses a different prompt: [`generate.md`](generate.md) + the syntax cards. That prompt asks for Mermaid text only (no code block), because the answer replaces the file:
- Reply with only the diagram text: no ``` lines, no words around it.
- Use the diagram type the request names. The card is the truth for this Mermaid version.
- Short labels in the user's language; readable ids such as `checkout`, not `A`.
- A new diagram is complete but small. A change returns the whole diagram. A fix changes only what stops parsing.

The app then checks the answer with Mermaid's own parser. If it does not parse, the app sends the error and the broken line back and asks again, up to two times, before it shows the draft.

## Why
Mermaid stops drawing at the first error. Unquoted labels with brackets are the most common error.
