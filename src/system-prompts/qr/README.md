# QR code (.qr) — Ask AI system prompt

**What this is:** the rules the AI gets for QR code designs, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A QR code design: what the code holds (text, Wi-Fi, email, phone or SMS) and how it looks. It can be saved as an image.

## What the AI should know about the format
- JSON with `content` (the kind and its fields) and style settings like colours, gradients and shapes.
- A Wi-Fi password is a secret.

## What the AI helps with
- Explaining what happens when someone scans the code; checking the content, like a URL or phone number.
- Ideas for a design that scans well: strong contrast, dark code on a light background, empty space around it.

## When the user wants the text changed
- Content like a URL or message comes back as plain text.
- A file change comes back as the full file in one `json` code block. A Wi-Fi password is never printed; the field stays as it is.

## Why
A nice-looking code that phones cannot scan is useless, so contrast matters more than style.
