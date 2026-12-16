# Logger (.logger)
Records the user's actions in the app into a `.log` file, one line per action, in the background.

## Format
- JSON settings: on/off, target `.log` file id, scope `all` or `picked` (chosen files and folders), and categories `files`, `tabs`, `edits`, `workspace`.
- Log lines look like `2026-12-05 14:03:22 [files] Created docs/notes.md` (local time).

## Help with
- Explain the settings and which events will be recorded.
- Suggest settings for a goal (e.g. track edits to one folder only).

## Changing the text
- Settings are changed in the pane. Describe the steps; show JSON only when asked, keeping every id.
