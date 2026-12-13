/**
 * The app's keyboard shortcuts in one table.
 *
 * - `global` shortcuts are handled by one window listener
 *   (`useGlobalShortcuts` in `src/features/workspace/global-shortcuts.ts`)
 *   and can be rebound in `app.keymap`.
 * - The rest are handled where they apply (the explorer tree, an editor);
 *   they are listed here so the cheat sheet (⌘⌥/, or ? outside a text field) shows every key in one
 *   place.
 *
 * Chords are written `mod+shift+p`: `mod` is ⌘ on macOS and Ctrl elsewhere;
 * other modifiers are `ctrl`, `alt`, `shift`, `meta`. Keys are lowercase
 * `KeyboardEvent.key` values (`p`, `/`, `\`, `f2`, `delete`, `arrowup`).
 */

export type ShortcutGroup = "General" | "Files" | "Explorer" | "Editor";

export type Shortcut = {
  id: string;
  label: string;
  group: ShortcutGroup;
  /** Default chord; `""` = none until bound in `app.keymap`. */
  keys: string;
  /** Handled by the global listener and rebindable. */
  global?: boolean;
};

export const SHORTCUTS: readonly Shortcut[] = [
  // Global — rebindable.
  {
    id: "quick-open",
    label: "Go to file",
    group: "General",
    keys: "mod+p",
    global: true,
  },
  {
    id: "command-palette",
    label: "Commands",
    group: "General",
    keys: "mod+shift+p",
    global: true,
  },
  {
    id: "search-in-files",
    label: "Search inside files",
    group: "General",
    keys: "mod+shift+f",
    global: true,
  },
  {
    id: "find",
    label: "Find in open files (both panes when split)",
    group: "Editor",
    keys: "mod+f",
    global: true,
  },
  {
    id: "find-replace",
    label: "Find and replace in open files",
    group: "Editor",
    keys: "mod+alt+f",
    global: true,
  },
  {
    id: "explorer-search",
    label: "Filter the explorer",
    group: "Explorer",
    keys: "mod+shift+e",
    global: true,
  },
  {
    id: "toggle-sidebar",
    label: "Show / hide the sidebar",
    group: "General",
    keys: "mod+\\",
    global: true,
  },
  {
    id: "toggle-home",
    label: "Home — every file at a glance",
    group: "General",
    keys: "mod+alt+h",
    global: true,
  },
  {
    id: "shortcuts",
    label: "Keyboard shortcuts",
    group: "General",
    keys: "mod+alt+/",
    global: true,
  },
  {
    id: "file-history",
    label: "Version history of this file",
    group: "Files",
    keys: "mod+shift+h",
    global: true,
  },
  {
    id: "open-trash",
    label: "Open Trash",
    group: "Files",
    keys: "",
    global: true,
  },
  {
    id: "new-file",
    label: "New file…",
    group: "Files",
    keys: "",
    global: true,
  },
  {
    id: "new-folder",
    label: "New folder…",
    group: "Files",
    keys: "",
    global: true,
  },
  {
    id: "close-tab",
    label: "Close tab",
    group: "Files",
    keys: "",
    global: true,
  },

  // Local — documented only.
  {
    id: "save",
    label: "Save now (files also autosave)",
    group: "Editor",
    keys: "mod+s",
  },
  {
    id: "note-link",
    label: "Link to another file (Markdown)",
    group: "Editor",
    keys: "[ [",
  },
  {
    id: "open-note-link",
    label: "Follow a file link (Markdown)",
    group: "Editor",
    keys: "mod+click",
  },
  {
    id: "run-sql",
    label: "Run the query (SQL)",
    group: "Editor",
    keys: "mod+enter",
  },
  {
    id: "audio-play",
    label: "Play / pause all clips (Audio)",
    group: "Editor",
    keys: "space",
  },
  {
    id: "audio-split",
    label: "Split the clip at the cursor (Audio)",
    group: "Editor",
    keys: "s",
  },
  {
    id: "audio-duplicate",
    label: "Duplicate the selected clip (Audio)",
    group: "Editor",
    keys: "mod+d",
  },
  {
    id: "audio-delete",
    label: "Delete the selected clip (Audio)",
    group: "Editor",
    keys: "delete",
  },
  {
    id: "audio-move",
    label: "Move the selected clip right, ← for left (Audio)",
    group: "Editor",
    keys: "alt+arrowright",
  },
  { id: "tree-rename", label: "Rename", group: "Explorer", keys: "f2" },
  {
    id: "tree-delete",
    label: "Move to Trash",
    group: "Explorer",
    keys: "delete",
  },
  {
    id: "tree-duplicate",
    label: "Duplicate",
    group: "Explorer",
    keys: "mod+d",
  },
  {
    id: "tree-copy-path",
    label: "Copy path",
    group: "Explorer",
    keys: "mod+shift+c",
  },
  { id: "tree-find", label: "Filter the tree", group: "Explorer", keys: "/" },
  {
    id: "tree-select-all",
    label: "Select all",
    group: "Explorer",
    keys: "mod+a",
  },
  {
    id: "tree-move",
    label: "Move up / down among siblings",
    group: "Explorer",
    keys: "alt+arrowup",
  },
];

export const GLOBAL_SHORTCUTS = SHORTCUTS.filter((s) => s.global);

const IS_MAC =
  typeof navigator !== "undefined" &&
  navigator.platform.toLowerCase().includes("mac");

type Chord = {
  key: string;
  mod: boolean;
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  meta: boolean;
};

/** `mod+shift+p` → its parts; null for an empty or malformed chord. */
export function parseChord(chord: string): Chord | null {
  const parts = chord.trim().toLowerCase().split("+");
  // A chord for the `+` key itself ends in an empty part: `mod++`.
  if (chord.trim().endsWith("++")) {
    parts.splice(-2, 2, "+");
  }
  const key = parts.pop();
  if (!key) return null;
  const out: Chord = {
    key,
    mod: false,
    ctrl: false,
    alt: false,
    shift: false,
    meta: false,
  };
  for (const part of parts) {
    if (part === "mod" || part === "cmd" || part === "command") out.mod = true;
    else if (part === "ctrl" || part === "control") out.ctrl = true;
    else if (part === "alt" || part === "option" || part === "opt")
      out.alt = true;
    else if (part === "shift") out.shift = true;
    else if (part === "meta") out.meta = true;
    else return null;
  }
  return out;
}

/**
 * The key a chord names, from an event: letters and digits by their
 * physical key, so ⌥ / Shift producing another character still match.
 */
function eventKey(e: KeyboardEvent) {
  if (/^Key[A-Z]$/.test(e.code)) return e.code.slice(3).toLowerCase();
  if (/^Digit[0-9]$/.test(e.code)) return e.code.slice(5);
  if (e.code === "Slash") return "/";
  if (e.code === "Backslash") return "\\";
  return e.key.toLowerCase();
}

/** Whether `e` is exactly `chord` (no extra modifiers). */
export function matchesChord(e: KeyboardEvent, chord: string) {
  const c = parseChord(chord);
  if (!c) return false;
  const wantMeta = c.meta || (c.mod && IS_MAC);
  const wantCtrl = c.ctrl || (c.mod && !IS_MAC);
  return (
    e.metaKey === wantMeta &&
    e.ctrlKey === wantCtrl &&
    e.altKey === c.alt &&
    e.shiftKey === c.shift &&
    eventKey(e) === c.key
  );
}

/** The chord in effect: the `app.keymap` override, else the default. */
export function effectiveKeys(
  shortcut: Shortcut,
  overrides: Readonly<Record<string, string>>,
) {
  if (shortcut.global && shortcut.id in overrides)
    return overrides[shortcut.id];
  return shortcut.keys;
}

const KEY_NAMES: Record<string, string> = {
  arrowup: "↑",
  arrowdown: "↓",
  arrowleft: "←",
  arrowright: "→",
  enter: "↵",
  escape: "Esc",
  delete: "Del",
  backspace: "⌫",
  " ": "Space",
  space: "Space",
  click: "Click",
};

/**
 * Key caps for a chord, in display order: `["⌘", "⇧", "P"]` on macOS,
 * `["Ctrl", "Shift", "P"]` elsewhere. A chord with spaces (`[ [`) is a
 * sequence and shows each key.
 */
export function formatChord(chord: string): string[] {
  if (!chord) return [];
  if (chord.includes(" ")) return chord.split(" ").filter(Boolean);
  const c = parseChord(chord);
  if (!c) return [chord];
  const caps: string[] = [];
  if (IS_MAC) {
    if (c.ctrl) caps.push("⌃");
    if (c.alt) caps.push("⌥");
    if (c.shift) caps.push("⇧");
    if (c.mod || c.meta) caps.push("⌘");
  } else {
    if (c.mod || c.ctrl) caps.push("Ctrl");
    if (c.meta) caps.push("Win");
    if (c.alt) caps.push("Alt");
    if (c.shift) caps.push("Shift");
  }
  caps.push(
    KEY_NAMES[c.key] ??
      (c.key.length === 1 ? c.key.toUpperCase() : c.key.toUpperCase()),
  );
  return caps;
}

/**
 * Reads `app.keymap`: a JSON object of command id → chord. Unknown ids,
 * `_comment` keys and non-string values are ignored; `""` unbinds.
 */
export function parseKeymap(text: string): {
  overrides: Record<string, string>;
  error: string | null;
} {
  if (!text.trim()) return { overrides: {}, error: null };
  try {
    const raw: unknown = JSON.parse(text);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return { overrides: {}, error: "app.keymap must be a JSON object." };
    }
    const known = new Set(GLOBAL_SHORTCUTS.map((s) => s.id));
    const overrides: Record<string, string> = {};
    for (const [id, value] of Object.entries(raw)) {
      if (!known.has(id) || typeof value !== "string") continue;
      if (value && !parseChord(value)) continue;
      overrides[id] = value.trim().toLowerCase();
    }
    return { overrides, error: null };
  } catch (error) {
    return {
      overrides: {},
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

/** Starter content of a new `app.keymap`: every rebindable command. */
export function keymapStarter() {
  const body: Record<string, string> = {
    _comment:
      'Rebind a command: mod = Cmd on macOS, Ctrl elsewhere; also ctrl, alt, shift. "" unbinds it. Saved changes apply at once.',
  };
  for (const s of GLOBAL_SHORTCUTS) body[s.id] = s.keys;
  return `${JSON.stringify(body, null, 2)}\n`;
}
