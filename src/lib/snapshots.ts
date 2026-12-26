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

/** Kinds that hold secrets or account links: never pictured, so Home can't leak them. */
const PRIVATE_KINDS = new Set(["env", "apikeys", "storage"]);

/** Whether a file of this name may be pictured. */
export function canSnapshot(name: string) {
  return !PRIVATE_KINDS.has(kindOf(name));
}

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
/** When each file last changed (saved), to skip re-picturing a fresh one. */
const lastChange = new Map<string, number>();
/** When each file's latest stored picture was started. */
const pictured = new Map<string, number>();

/** Notes that file `id` changed, so its snapshot is stale. */
export function markSnapshotStale(id: string) {
  lastChange.set(id, Date.now());
}

/** Whether file `id` was pictured since its last change. */
export function snapshotFresh(id: string) {
  const at = pictured.get(id);
  return at != null && at >= (lastChange.get(id) ?? 0);
}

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

/* ---- pacing ------------------------------------------------------------
 * Cloning a pane reads the computed style of every node. Left alone that
 * is one long task (hundreds of ms on a big editor) that freezes whatever
 * is animating. So the clone works in short slices inside idle periods,
 * and waits while an animation is running (Home flowing in or out, …).
 */

/** Longest a slice may run when the browser gives no idle estimate. */
const MIN_SLICE = 4;
/** Give up waiting for animations to end after this long. */
const MAX_WAIT = 4000;

let sliceEnd = 0;

function idle(): Promise<number> {
  return new Promise((resolve) => {
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback((d) => resolve(d.timeRemaining()), {
        timeout: 1000,
      });
    } else {
      setTimeout(() => resolve(MIN_SLICE), 16);
    }
  });
}

/** A finite animation (transition, WAAPI, motion) is running somewhere. */
function animating() {
  return document.getAnimations().some((a) => {
    if (a.playState !== "running") return false;
    // Spinners and other endless loops would block forever: ignore them.
    const end = a.effect?.getComputedTiming().endTime;
    return typeof end === "number" && Number.isFinite(end);
  });
}

/** Waits for an idle moment with nothing animating, then opens a slice. */
async function quiet() {
  const giveUp = performance.now() + MAX_WAIT;
  let budget = await idle();
  while (animating() && performance.now() < giveUp) {
    await new Promise((r) => setTimeout(r, 100));
    budget = await idle();
  }
  sliceEnd = performance.now() + Math.max(MIN_SLICE, budget);
}

/** Called per cloned node: yields once the current slice is used up. */
function pace() {
  return performance.now() < sliceEnd ? undefined : quiet();
}

/* ---- capture ------------------------------------------------------------ */

type Shot = typeof import("modern-screenshot");
type ShotContext = Awaited<ReturnType<Shot["createContext"]>>;

/** Pictures are drawn about this many pixels wide: a card at 2×. */
const OUTPUT_WIDTH = 720;
/**
 * Chromium (Electron too) decodes SVG images fine; the redraw workaround
 * for Safari/Firefox would re-rasterize the whole picture several times.
 */
const CHROMIUM = /Chrome\//.test(navigator.userAgent);

/**
 * One capture context, kept between captures: it holds the style sandbox
 * (an iframe) and the embedded web fonts, which are costly to rebuild.
 */
let shared: ShotContext | null = null;

async function contextFor(lib: Shot, el: HTMLElement) {
  if (!shared) {
    shared = await lib.createContext(el, {
      type: "image/webp",
      quality: 0.82,
      timeout: 4000,
      features: { fixSvgXmlDecode: !CHROMIUM },
      // Frames are cross-origin and floating chrome (Ask AI, selection
      // bubbles) isn't part of the file.
      filter: (node) =>
        !(node instanceof HTMLIFrameElement) &&
        !(
          node instanceof HTMLElement && node.dataset.snapshotSkip !== undefined
        ),
      onCloneEachNode: pace,
      // Serializing and drawing the picture can't be sliced: do it idle.
      onCreateForeignObjectSvg: quiet,
    });
  } else {
    await lib.waitUntilLoad(el, { timeout: shared.timeout });
  }
  return shared;
}

async function doCapture(id: string, el: HTMLElement) {
  if (document.hidden || !el.isConnected) return;
  const width = el.clientWidth;
  const height = el.clientHeight;
  if (width < 40 || height < 40) return;
  const started = Date.now();
  const lib = await import("modern-screenshot");
  await quiet();
  if (document.hidden || !el.isConnected) return;
  const ctx = await contextFor(lib, el);
  ctx.node = el;
  ctx.width = width;
  ctx.height = height;
  ctx.scale = Math.min(2, OUTPUT_WIDTH / width);
  ctx.backgroundColor = getComputedStyle(document.body).backgroundColor;
  ctx.fontFamilies.clear();
  ctx.shadowRoots = [];
  ctx.requests.clear();
  let blob: Blob;
  try {
    blob = await lib.domToBlob(ctx);
  } catch (error) {
    // A half-run capture leaves the context dirty: start fresh next time.
    lib.destroyContext(ctx);
    shared = null;
    throw error;
  }
  if (!blob || blob.size === 0) return;
  const at = Date.now();
  await store.setItem<StoredSnapshot>(id, { blob, at });
  put(id, { url: URL.createObjectURL(blob), at });
  pictured.set(id, started);
}

/** Ids of every file with a stored snapshot (for diagnostics). */
export async function snapshotIds(): Promise<string[]> {
  return store.keys().catch(() => [] as string[]);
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
