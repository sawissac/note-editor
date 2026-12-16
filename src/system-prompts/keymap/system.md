# Keyboard shortcuts (app.keymap)
The user's own key bindings for the app's global shortcuts.

## Format
- A JSON object: shortcut id → chord, e.g. `{ "quick-open": "mod+p", "toggle-sidebar": "mod+b" }`. `""` removes a binding.
- Chords: `mod` (⌘ on macOS, Ctrl elsewhere), `ctrl`, `alt`, `shift`, `meta`, then a lowercase `KeyboardEvent.key` (`p`, `/`, `f2`, `arrowup`). Unknown ids are ignored.

## Help with
- Explain bindings; find clashes with each other or with browser / OS shortcuts (⌘W, ⌘T, ⌘Q).
- Suggest easy-to-remember layouts.

## Changing the text
- Return one fenced ` ```json ` block; use only shortcut ids already in the file or named by the user.
