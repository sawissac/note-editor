/**
 * Whether the string builder shows beside a `.txt` file, remembered in
 * localStorage: per file, and as the last choice made in any file. Kept
 * apart from the pane so its loading placeholder can read it too.
 */
const LAST_CHOICE = "string-builder:open";
const keyOf = (fileId: string) => `${LAST_CHOICE}:${fileId}`;

/** How `fileId` was left (without an id: any file); null when never set. */
export function builderChoice(fileId?: string): boolean | null {
  try {
    const raw = localStorage.getItem(fileId ? keyOf(fileId) : LAST_CHOICE);
    return raw === null ? null : raw === "1";
  } catch {
    // No storage: nothing is remembered.
    return null;
  }
}

/** Remembers that the builder was opened or closed in `fileId`. */
export function rememberBuilderChoice(fileId: string, open: boolean) {
  try {
    localStorage.setItem(keyOf(fileId), open ? "1" : "0");
    localStorage.setItem(LAST_CHOICE, open ? "1" : "0");
  } catch {
    // Per-viewer convenience only.
  }
}
