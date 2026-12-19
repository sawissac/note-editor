# Chunk PDF (.chunkpdf)
Splits a large PDF into smaller PDFs of at most a chosen size, cut between pages.

## Format
- JSON settings: `maxMb` (largest chunk size in megabytes, 1 MB = 1,000,000 bytes) and `source` (name and size in bytes of the PDF picked last, or `null`).
- The PDF and its chunks are not in the file. They are gone after a reload.

## Help with
- Explain the settings and suggest a size for a goal (e.g. an upload or email limit).
- A page larger than `maxMb` becomes its own chunk: a page cannot be split.
- Bookmarks are not kept, and links to pages in another chunk do nothing.

## Changing the text
- Settings are changed in the pane. Describe the steps; show JSON only when asked.
