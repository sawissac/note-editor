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
  setContent(id: string, value: FileContent): Promise<FileContent> {
    if (memory) {
      memory.contents.set(id, value);
      return Promise.resolve(value);
    }
    return contents.setItem<FileContent>(id, value);
  },
  removeContent(id: string): Promise<void> {
    if (memory) {
      memory.contents.delete(id);
      return Promise.resolve();
    }
    return contents.removeItem(id);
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
