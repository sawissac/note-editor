import { isStorageInMemory } from "@/lib/storage";

/**
 * Keeps the last edits when the page goes away: the tab or window closes, it
 * reloads, or the system drops a hidden page.
 *
 * Edits wait a moment before they are saved, and IndexedDB finishes a write
 * some time after it is asked to, which a closing page may not live to see.
 * So when the page is hidden or closed:
 * 1. everything still waiting is saved at once ({@link onLeave});
 * 2. text whose save has not finished is copied to `localStorage`, which
 *    writes before the page can go. The copy is removed when the save does
 *    finish; one that is still there at the next start is put back
 *    ({@link readUnsaved}).
 */

/** `localStorage` keys: this, then the file id. */
const PREFIX = "bento:unsaved:";

const savers = new Set<() => void>();
/** Text on its way to IndexedDB, by file id. */
const inFlight = new Map<string, string>();
let paused = false;
let listening = false;

/** Copies the text that is still on its way to `localStorage`. */
function copyInFlight() {
  if (paused || isStorageInMemory()) return;
  for (const [id, text] of inFlight) {
    try {
      localStorage.setItem(
        PREFIX + id,
        JSON.stringify({ text, at: Date.now() }),
      );
    } catch {
      // Full or blocked: the IndexedDB write is still under way.
    }
  }
}

function leave() {
  for (const save of savers) save();
  copyInFlight();
}

function listen() {
  if (listening) return;
  listening = true;
  // No single event covers every way out: closing a window, a reload and a
  // hidden page dropped by the system each send different ones.
  window.addEventListener("beforeunload", leave);
  window.addEventListener("pagehide", leave);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") leave();
  });
}

/**
 * Runs `save` when the page is hidden or closing. It must be safe to call
 * with nothing to save, and start its write before returning. Returns the
 * function that stops it.
 */
export function onLeave(save: () => void) {
  listen();
  savers.add(save);
  return () => {
    savers.delete(save);
  };
}

/**
 * Marks `text` as on its way to IndexedDB. Call the returned function once it
 * is stored, and not when storing failed: then the text is still copied when
 * the page closes, and tried again at the next start.
 */
export function holdUnsaved(id: string, text: string) {
  listen();
  inFlight.set(id, text);
  return () => {
    // A newer edit of the file took over: that one's save clears the copy.
    if (inFlight.get(id) !== text) return;
    inFlight.delete(id);
    dropUnsaved(id);
  };
}

/** Removes a file's copy, if it has one. */
export function dropUnsaved(id: string) {
  try {
    localStorage.removeItem(PREFIX + id);
  } catch {
    // Blocked storage never held a copy.
  }
}

/**
 * Stops making copies (a workspace restore is replacing every file, and an
 * old edit must not come back over it). Pass false to start again.
 */
export function pauseUnsaved(value: boolean) {
  paused = value;
}

/**
 * The copies left by the last session. They stay in `localStorage` until the
 * text is stored ({@link holdUnsaved}) or not needed ({@link dropUnsaved}).
 */
export function readUnsaved() {
  const found: { id: string; text: string; at: number }[] = [];
  try {
    const keys = Object.keys(localStorage).filter((k) => k.startsWith(PREFIX));
    for (const key of keys) {
      try {
        const { text, at } = JSON.parse(
          localStorage.getItem(key) ?? "",
        ) as Record<string, unknown>;
        if (typeof text === "string" && typeof at === "number") {
          found.push({ id: key.slice(PREFIX.length), text, at });
        }
      } catch {
        // Not a copy this version can read.
      }
    }
  } catch {
    // Storage is blocked: nothing was copied either.
  }
  return found;
}

let asked = false;

/**
 * Asks the browser not to clear Bento's files when the disk runs low; by
 * default it may. Once per session, after a save, so there is something to
 * protect. Chrome, Safari and the desktop app answer by themselves; Firefox
 * asks the user.
 */
export function protectStorage() {
  if (asked || isStorageInMemory()) return;
  asked = true;
  const manager = navigator.storage as StorageManager | undefined;
  if (!manager?.persist) return;
  void manager
    .persisted()
    .then((already) => already || manager.persist())
    .catch(() => undefined);
}
