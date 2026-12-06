import localforage from "localforage";
import * as React from "react";

import { kindOf } from "@/lib/file-types";

/**
 * Picture snapshots of files as they look in their editor, for the Home
 * view's cards. An open pane captures its own body (see
 * `useSnapshotCapture`) a moment after it settles, after saves, and when
 * Home opens; the picture is a small WebP kept in IndexedDB, one per file id.
 *
 * The capture library (`modern-screenshot`) is fetched the first time a
 * snapshot is taken, so it never weighs on the boot bundle.
 */
const store = localforage.createInstance({
  name: "note-editor",
  storeName: "snapshots",
});

type StoredSnapshot = { blob: Blob; at: number };
export type Snapshot = { url: string; at: number };

/** Kinds that hold secrets: never pictured, so Home can't leak them. */
const PRIVATE_KINDS = new Set(["env", "apikeys"]);

/** Whether a file of this name may be pictured. */
export function canSnapshot(name: string) {
  return !PRIVATE_KINDS.has(kindOf(name));
}

/** Card pictures are drawn about this wide (CSS px), at 2× for sharpness. */
const TARGET_WIDTH = 720;
/** A file is re-pictured at most this often, unless forced. */
const MIN_INTERVAL = 6000;

// id → snapshot (object URL), or null once storage was read and had none.
const cache = new Map<string, Snapshot | null>();
const reading = new Set<string>();
const listeners = new Set<() => void>();
const lastCapture = new Map<string, number>();

function emit() {
  for (const fn of listeners) fn();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function put(id: string, snap: Snapshot | null) {
  const old = cache.get(id);
  if (old && old.url !== snap?.url) URL.revokeObjectURL(old.url);
  cache.set(id, snap);
  emit();
}

function read(id: string) {
  if (cache.has(id) || reading.has(id)) return;
  reading.add(id);
  store
    .getItem<StoredSnapshot>(id)
    .then((saved) => {
      // A capture may have landed while storage was being read.
      if (cache.get(id)) return;
      put(
        id,
        saved?.blob
          ? { url: URL.createObjectURL(saved.blob), at: saved.at }
          : null,
      );
    })
    .catch(() => put(id, null))
    .finally(() => reading.delete(id));
}

/**
 * The file's latest snapshot, or null while there is none (yet). Reads it
 * from storage on first use and re-renders when a newer one is captured.
 */
export function useSnapshot(id: string | undefined): Snapshot | null {
  const snap = React.useSyncExternalStore(subscribe, () =>
    id ? (cache.get(id) ?? null) : null,
  );
  React.useEffect(() => {
    if (id) read(id);
  }, [id]);
  return snap;
}

// One capture at a time: each walks and clones a whole pane.
let queue: Promise<unknown> = Promise.resolve();

/**
 * Pictures `el` as file `id`'s snapshot. Skipped when the file was
 * pictured moments ago (unless `force`), when the element has no size
 * (hidden, collapsed split) or the tab is in the background.
 */
export function captureSnapshot(
  id: string,
  el: HTMLElement,
  { force = false }: { force?: boolean } = {},
) {
  const now = Date.now();
  if (!force && now - (lastCapture.get(id) ?? 0) < MIN_INTERVAL) return;
  lastCapture.set(id, now);
  queue = queue
    .then(() => doCapture(id, el))
    .catch((error) => {
      // A pane that can't be pictured (tainted canvas, …) keeps its fallback.
      if (import.meta.env.DEV) console.warn("[snapshot]", id, error);
    });
}

async function doCapture(id: string, el: HTMLElement) {
  if (document.hidden || !el.isConnected) return;
  const width = el.clientWidth;
  const height = el.clientHeight;
  if (width < 40 || height < 40) return;
  const { domToBlob } = await import("modern-screenshot");
  const blob = await domToBlob(el, {
    width,
    height,
    type: "image/webp",
    quality: 0.82,
    scale: Math.min(1, TARGET_WIDTH / width) * 2,
    backgroundColor: getComputedStyle(document.body).backgroundColor,
    // Frames are cross-origin and floating chrome (Ask AI, selection
    // bubbles) isn't part of the file.
    filter: (node) =>
      !(node instanceof HTMLIFrameElement) &&
      !(node instanceof HTMLElement && node.dataset.snapshotSkip !== undefined),
    timeout: 4000,
  });
  if (!blob || blob.size === 0) return;
  const at = Date.now();
  await store.setItem<StoredSnapshot>(id, { blob, at });
  put(id, { url: URL.createObjectURL(blob), at });
}

/** Drops snapshots of files that no longer exist (nor wait in the trash). */
export async function pruneSnapshots(keep: ReadonlySet<string>) {
  const keys = await store.keys().catch(() => [] as string[]);
  await Promise.all(
    keys
      .filter((id) => !keep.has(id))
      .map((id) => {
        cache.delete(id);
        return store.removeItem(id);
      }),
  );
}
