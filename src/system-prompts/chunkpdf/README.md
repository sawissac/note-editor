# Chunk PDF (.chunkpdf) — Ask AI system prompt

**What this is:** the rules the AI gets for chunk PDF files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A `.chunkpdf` file cuts a large PDF into smaller PDFs. The user picks the PDF and the largest size a chunk may have. Cuts are always between pages.

## What the AI should know about the format
- JSON settings: `maxMb` is the largest chunk size in megabytes (1 MB = 1,000,000 bytes). `source` is the name and size of the PDF picked last, or `null`.
- The PDF and the chunks are not stored in the file. After a reload the user picks the PDF again.

## What the AI helps with
- Explaining the settings, and suggesting a size for a goal such as an upload or email limit.
- Explaining why a chunk is larger than the limit: one page can't be split.
- Explaining what is lost: bookmarks, and links to pages in another chunk.

## When the user wants the text changed
- Settings are changed in the pane. The AI explains the steps, and shows JSON only when asked.

## Why
The file holds only two settings, so the pane is the quickest and safest way to change them.
