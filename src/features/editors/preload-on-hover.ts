import * as React from "react";

import { preloadPane } from "@/features/editors/pane-registry";
import { useAppStore } from "@/store";

/** Resting on a file this long reads as "about to open it". */
const DWELL_MS = 80;
/** Open tabs whose editors are fetched ahead after start-up. */
const MAX_TABS = 6;

/**
 * Not when the user asked their browser to save data, and not offline: some
 * browsers remember a failed import, so a failed guess here would also break
 * opening the file once the network is back.
 */
function mayPreload() {
  const { connection, onLine } = navigator as Navigator & {
    connection?: { saveData?: boolean };
  };
  return onLine && connection?.saveData !== true;
}

let timer: ReturnType<typeof setTimeout> | undefined;

/**
 * Pointer handlers for a row, tab or card that opens the file `name`: its
 * editor downloads while the pointer rests on it, or at the latest when the
 * button goes down, so it is often there by the time the click lands. One
 * pointer, one timer: moving on to another file drops the last one's. A
 * finger going down may be a scroll, so touch only counts resting.
 */
export function preloadOnHover(name: string) {
  const preload = () => {
    clearTimeout(timer);
    if (mayPreload()) void preloadPane(name);
  };
  return {
    onPointerEnter: () => {
      clearTimeout(timer);
      timer = setTimeout(preload, DWELL_MS);
    },
    onPointerLeave: () => clearTimeout(timer),
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType !== "touch") preload();
    },
  };
}

/** Resolves when the main thread is free (or after `timeout` ms at most). */
function idle(timeout = 4000) {
  return new Promise<void>((resolve) => {
    if (typeof window.requestIdleCallback === "function") {
      window.requestIdleCallback(() => resolve(), { timeout });
    } else setTimeout(resolve, 500);
  });
}

/**
 * After start-up, fetches the editors of the open tabs one by one in idle
 * moments, so the first switch to each of them is instant. The active tab's
 * goes first: it is loading already, and the others should not compete with
 * it. The note editor comes last whatever is open, since new files are notes
 * by default.
 */
export function usePreloadOpenTabs() {
  const store = useAppStore();
  React.useEffect(() => {
    let live = true;
    void (async () => {
      const { tabs, fs } = store.getState();
      const names = [tabs.activeId, ...tabs.openIds]
        .flatMap((id) => (id && fs.nodes[id]?.name) || [])
        .slice(0, MAX_TABS);
      for (const name of [...names, "note.md"]) {
        await idle();
        if (!live) return;
        if (mayPreload()) await preloadPane(name);
      }
    })();
    return () => {
      live = false;
    };
  }, [store]);
}
