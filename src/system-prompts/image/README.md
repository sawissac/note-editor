# Image (.img) — Ask AI system prompt

**What this is:** the rules the AI gets for image files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A picture file. The user can crop, resize, adjust and convert it.

## What the AI should know about the format
- The file is binary, so the AI does not see the picture. It only gets text the user picked or wrote.

## What the AI helps with
- Explaining formats (PNG, JPEG, WebP and others), quality against file size, and resolution.
- Suggesting sizes for the web, print, social media or icons; writing alt text or captions from the user's description.

## When the user wants the text changed
- Plain text answers. The AI never says it can see the picture, and asks for a description when it needs one.

## Why
The AI gets no pixels. Pretending to see the picture would give false answers.
