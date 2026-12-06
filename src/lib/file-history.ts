import localforage from "localforage";

import type { FileContent } from "@/lib/storage";

/**
 * Local version history: a few snapshots of each file's content, kept in
 * IndexedDB next to the workspace.
 *
 * Saves arrive at every pause in typing, so they are folded into
 * checkpoints: a save within {@link CHECKPOINT_MS} of the newest snapshot
 * overwrites it, a later one starts a new snapshot. The newest snapshot
 * therefore always matches what is stored, and older ones are at least that
 * far apart.
 *
 * Two stores, so a save writes one snapshot's bytes rather than the whole
 * history: `history` holds each file's list of {@link SnapshotMeta},
 * `history-blobs` holds each snapshot's content by its key.
 */
const index = localforage.createInstance({
  name: "note-editor",
  storeName: "history",
});
const blobs = localforage.createInstance({
  name: "note-editor",
  storeName: "history-blobs",
});

export type SnapshotMeta = {
  /** Key of the content in the blob store. */
  key: string;
  /** When this content was last saved. */
  at: number;
  /** Bytes (binary) or characters (text). */
  size: number;
};

/** Saves closer together than this fold into one snapshot. */
export const CHECKPOINT_MS = 5 * 60 * 1000;
/** Snapshots kept per text file; the oldest are dropped. */
const MAX_TEXT = 40;
/** Snapshots kept per binary file (PDF, Word, Excel, images). */
const MAX_BINARY = 8;
/** Binary files above this size are not versioned at all. */
const MAX_BINARY_BYTES = 8 * 1024 * 1024;

const sizeOf = (content: FileContent) =>
  typeof content === "string" ? content.length : content.byteLength;

function sameContent(a: FileContent, b: FileContent) {
  if (typeof a === "string" || typeof b === "string") return a === b;
  if (a.byteLength !== b.byteLength) return false;
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
}

/** Per-file write queue, so two saves of one file never interleave. */
const queues = new Map<string, Promise<unknown>>();

function queued<T>(id: string, task: () => Promise<T>): Promise<T> {
  const run = (queues.get(id) ?? Promise.resolve()).then(task, task);
  queues.set(
    id,
    run.catch(() => undefined),
  );
  return run;
}

/** The newest snapshot's content per file, as last written this session. */
const newest = new Map<string, FileContent>();

/** Every snapshot of `id`, oldest first (metadata only). */
export async function listSnapshots(id: string): Promise<SnapshotMeta[]> {
  const list = await index.getItem<SnapshotMeta[]>(id).catch(() => null);
  return Array.isArray(list) ? list : [];
}

/** One snapshot's content; null when it is gone. */
export async function readSnapshot(key: string) {
  return blobs.getItem<FileContent>(key).catch(() => null);
}

/** Whether `id` has any history yet. */
export async function hasHistory(id: string) {
  return (await listSnapshots(id)).length > 0;
}

/**
 * Records `content` as `id`'s newest version. `previous` is what storage
 * held before this save: when the file has no history yet it becomes the
 * first snapshot, so the version before the first edit can be restored.
 * `checkpoint` forces a new snapshot (used around a restore).
 */
export function recordSnapshot(
  id: string,
  content: FileContent,
  {
    previous,
    checkpoint = false,
  }: { previous?: FileContent | null; checkpoint?: boolean } = {},
) {
  return queued(id, async () => {
    const binary = typeof content !== "string";
    if (binary && sizeOf(content) > MAX_BINARY_BYTES) return;
    const list = await listSnapshots(id);
    const now = Date.now();
    if (!list.length && previous != null && sizeOf(previous) > 0) {
      if (!sameContent(previous, content)) {
        // Back-dated so the first real save never folds into it.
        const first: SnapshotMeta = {
          key: `${id}:${now - CHECKPOINT_MS}`,
          at: now - CHECKPOINT_MS,
          size: sizeOf(previous),
        };
        await blobs.setItem(first.key, previous);
        list.push(first);
      }
    }
    const last = list.at(-1);
    if (last) {
      const lastContent =
        newest.get(id) ?? (await readSnapshot(last.key)) ?? undefined;
      if (lastContent !== undefined && sameContent(lastContent, content)) {
        newest.set(id, content);
        return;
      }
    }
    // Fold into the newest snapshot — but never into the very first one,
    // which keeps the file as it was before this run of edits.
    const fold =
      last && !checkpoint && list.length > 1 && now - last.at < CHECKPOINT_MS;
    const entry: SnapshotMeta = fold
      ? { key: last.key, at: now, size: sizeOf(content) }
      : { key: `${id}:${now}`, at: now, size: sizeOf(content) };
    await blobs.setItem(entry.key, content);
    if (fold) list[list.length - 1] = entry;
    else list.push(entry);
    const max = binary ? MAX_BINARY : MAX_TEXT;
    const dropped = list.splice(0, Math.max(0, list.length - max));
    await index.setItem(id, list);
    newest.set(id, content);
    await Promise.all(dropped.map((d) => blobs.removeItem(d.key)));
  });
}

/** Forgets the history of these files (purged from the trash). */
export async function removeHistory(ids: string[]) {
  await Promise.all(
    ids.map((id) =>
      queued(id, async () => {
        const list = await listSnapshots(id);
        await Promise.all(list.map((s) => blobs.removeItem(s.key)));
        await index.removeItem(id);
        newest.delete(id);
      }).catch(() => undefined),
    ),
  );
}

/** Forgets every file's history (a workspace replace). */
export async function clearHistory() {
  newest.clear();
  await Promise.all([index.clear(), blobs.clear()]).catch(() => undefined);
}
