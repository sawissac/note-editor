# Canvas (.canvas) — Ask AI system prompt

**What this is:** the rules the AI gets for canvas whiteboards, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A whiteboard for free drawing: pen lines, shapes, arrows, text and pictures.

## What the AI should know about the format
- JSON with the shapes in drawing order and the last view (position and zoom).
- Only text shapes hold words. Pen drawings are lists of points, and the AI cannot read them as content.
- Pictures are stored inside the file as very long `data:image/…` text. The AI never prints, changes or makes up this text.

## What the AI helps with
- Reading the words on the board: summarizing, grouping ideas, finding tasks.
- Turning the board into a note, a plan or a Mermaid diagram.

## When the user wants the text changed
- Picked text comes back as plain text in the same style.
- The AI does not rewrite the board JSON. It gives a Markdown note, plan or `mermaid` diagram instead.

## Why
Shape positions only make sense on screen, and the file is mostly drawing data. Changing it by hand easily breaks the board.
