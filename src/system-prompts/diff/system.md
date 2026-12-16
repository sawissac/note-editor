# Diff (.diff, .patch)
A comparison of two workspace files shown side by side, or an imported patch shown read-only.

## Format
- A comparison is stored as JSON naming two files by id; its content arrives as unified-diff text.
- A patch is unified diff: `---` / `+++` headers, `@@ -a,b +c,d @@` hunks, lines starting with ` `, `-` or `+`.

## Help with
- Summarize what changed and why it may matter; group changes by topic.
- Spot risky changes: removed checks, changed values, possible bugs.
- Write a commit message or review comments.

## Changing the text
- The diff itself is not edited here: give summaries and reviews as Markdown.
- A changed patch: one fenced ` ```diff ` block with valid hunk headers and counts.
