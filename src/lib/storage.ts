import localforage from "localforage";

/**
 * Two IndexedDB stores (via localforage):
 * - `meta`: the workspace tree, open tabs and settings — small, saved often.
 * - `contents`: one entry per file id — a string for text files, an
 *   ArrayBuffer for PDF / DOCX / XLSX.
 */
const meta = localforage.createInstance({
  name: "note-editor",
  storeName: "meta",
});

const contents = localforage.createInstance({
  name: "note-editor",
  storeName: "contents",
});

export type FileContent = string | ArrayBuffer;

/**
 * Set by {@link keepStorageInMemory}: every read and write goes to these
 * maps instead of IndexedDB, and is gone on reload.
 */
let memory: {
  meta: Map<string, unknown>;
  contents: Map<string, FileContent>;
} | null = null;

/**
 * Switches storage to memory for the rest of this page load: nothing is
 * read from or written to IndexedDB afterwards. For pages that run the
 * editors on sample files, away from the user's workspace (the welcome
 * page's live preview).
 */
export function keepStorageInMemory() {
  memory ??= { meta: new Map(), contents: new Map() };
}

/** True once {@link keepStorageInMemory} has run. */
export function isStorageInMemory() {
  return memory !== null;
}

/** A text file as stored, and the same text lowercased for search. */
export type SearchText = { text: string; lower: string };

/** Most characters (text plus lowercased copy) kept for search at once. */
const SEARCH_BUDGET = 16_000_000;
/** How long the search copies outlive the last search. */
const SEARCH_IDLE_MS = 30_000;

const searchCache = new Map<string, SearchText>();
let searchChars = 0;
let searchIdleTimer: ReturnType<typeof setTimeout> | undefined;
/**
 * Bumped by every write to a file. A read that started before a write is
 * not cached after it. Never reset, so a stale read cannot match again.
 */
const writeCounts = new Map<string, number>();

function sizeOf(entry: SearchText) {
  return entry.text.length + entry.lower.length;
}

/** Removes a file's search copy from the cache, if it has one. */
function dropSearchCopy(id: string) {
  const old = searchCache.get(id);
  if (old) {
    searchChars -= sizeOf(old);
    searchCache.delete(id);
  }
}

/** Drops a file's search copy, and marks any read still in flight stale. */
function invalidateSearch(id: string) {
  writeCounts.set(id, (writeCounts.get(id) ?? 0) + 1);
  dropSearchCopy(id);
}

/**
 * Keeps a search copy while there is room. A full cache keeps what it has: a
 * search reads the files in the same order every time, so making room by
 * dropping the oldest would drop each copy just before it is needed again.
 */
function rememberSearch(id: string, entry: SearchText) {
  dropSearchCopy(id);
  // One huge file must not take the room of many others.
  if (sizeOf(entry) > SEARCH_BUDGET / 4) return;
  if (searchChars + sizeOf(entry) > SEARCH_BUDGET) return;
  searchCache.set(id, entry);
  searchChars += sizeOf(entry);
}

/**
 * Restarted by every search read. Another window of the app can change a
 * file without this one knowing, so the copies are only held while someone
 * is searching.
 */
function restartSearchIdleTimer() {
  clearTimeout(searchIdleTimer);
  searchIdleTimer = setTimeout(() => {
    searchCache.clear();
    searchChars = 0;
  }, SEARCH_IDLE_MS);
}

export const storage = {
  getMeta<T>(key: string): Promise<T | null> {
    if (memory) return Promise.resolve((memory.meta.get(key) as T) ?? null);
    return meta.getItem<T>(key);
  },
  setMeta<T>(key: string, value: T): Promise<T> {
    if (memory) {
      memory.meta.set(key, value);
      return Promise.resolve(value);
    }
    return meta.setItem<T>(key, value);
  },
  getContent(id: string): Promise<FileContent | null> {
    if (memory) return Promise.resolve(memory.contents.get(id) ?? null);
    return contents.getItem<FileContent>(id);
  },
  /**
   * A text file's content plus a lowercased copy, kept for full-text search.
   * Null when there is no text content. Editors read `getContent`, not this.
   */
  async getSearchText(id: string): Promise<SearchText | null> {
    restartSearchIdleTimer();
    const cached = searchCache.get(id);
    if (cached) return cached;
    const started = writeCounts.get(id) ?? 0;
    const content = await storage.getContent(id);
    if (typeof content !== "string") return null;
    const entry = { text: content, lower: content.toLowerCase() };
    if ((writeCounts.get(id) ?? 0) === started) rememberSearch(id, entry);
    return entry;
  },
  async setContent(id: string, value: FileContent): Promise<FileContent> {
    invalidateSearch(id);
    try {
      if (memory) {
        memory.contents.set(id, value);
        return value;
      }
      return await contents.setItem<FileContent>(id, value);
    } finally {
      invalidateSearch(id);
    }
  },
  async removeContent(id: string): Promise<void> {
    invalidateSearch(id);
    try {
      if (memory) {
        memory.contents.delete(id);
        return;
      }
      await contents.removeItem(id);
    } finally {
      invalidateSearch(id);
    }
  },
  /** Every file id with stored content. */
  contentKeys(): Promise<string[]> {
    if (memory) return Promise.resolve([...memory.contents.keys()]);
    return contents.keys();
  },
};

export function toArrayBuffer(bytes: ArrayBuffer | Uint8Array): ArrayBuffer {
  if (bytes instanceof ArrayBuffer) return bytes;
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function downloadFile(
  name: string,
  data: FileContent | Blob,
  type: string,
) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
