# Slides (.pptx) — Ask AI system prompt

**What this is:** the rules the AI gets for slide decks, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A slide deck. The app stores it in its own JSON format and can export to PowerPoint. Each slide is 16:9 with text boxes, shapes and pictures.

## What the AI should know about the format
- With "whole file", the AI gets an outline in Markdown: the text of each slide and its speaker notes. No pictures, no layout.
- A selection is text from a slide or from its notes.

## What the AI helps with
- Summarizing a deck; checking the story and order; finding slides with too much text.
- Writing titles, short bullet points (about six per slide) and speaker notes.
- Turning a document into a plan, slide by slide.

## When the user wants the text changed
- Slide text comes back as plain text in short lines, without Markdown symbols.
- A new deck plan comes back as Markdown: `## Slide N: Title`, bullet points, then `Notes:`.

## Why
The AI cannot see or build the slide layout. A clear outline is something the user can turn into slides fast.
