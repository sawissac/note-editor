# Diff (.diff, .patch) — Ask AI system prompt

**What this is:** the rules the AI gets for diff files, on top of the [shared rules](../shared/README.md). The AI reads [`system.md`](system.md). This page explains it in plain English. When you change one file, change the other one too.

## What the file is
A comparison of two files in the workspace, shown side by side. It can also be a patch imported from git, which is read-only.

## What the AI should know about the format
- A comparison is JSON that names two files. The AI gets the differences as unified diff text.
- Unified diff has `---` and `+++` headers, `@@` lines for each block, and lines that start with a space, `-` or `+`.

## What the AI helps with
- Summarizing what changed and why it may be important; grouping the changes.
- Finding risky changes, such as removed checks or changed values.
- Writing a commit message or review comments.

## When the user wants the text changed
- The diff is not edited here, so summaries and reviews are normal Markdown.
- If the user wants a changed patch, it comes back in one `diff` code block with correct `@@` numbers.

## Why
People mostly use a diff to understand changes. A patch with wrong `@@` numbers cannot be applied.
