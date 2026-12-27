import * as React from "react";

import {
  canSnapshot,
  captureSnapshot,
  markSnapshotStale,
  snapshotFresh,
} from "@/lib/snapshots";
import { useAppSelector } from "@/store";

/** Runs `fn` when the main thread is free (or after `timeout` ms at most). */
function whenIdle(fn: () => void, timeout = 2000) {
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(fn, { timeout });
    return () => window.cancelIdleCallback(handle);
  }
  // Safari: no idle callback; a short delay keeps it off the busy frame.
  const handle = setTimeout(fn, 200);
  return () => clearTimeout(handle);
}

/** Wait after the pane is ready before the first picture: editors settle. */
const FIRST_DELAY = 1500;
/** Wait after a save: typing usually comes in bursts. */
const SAVE_DELAY = 2500;
/**
 * Home's opening animation, and the explorer being put away after it
 * (the editor widens): picture once both have settled.
 */
const HOME_DELAY = 800;

/**
 * Keeps file `id`'s Home snapshot fresh while its pane is open: pictures
 * the pane body shortly after it is ready, after each save, and when Home
 * opens if the file changed since its last picture (the workbench stays
 * mounted under Home, so the picture shows what was on screen). Captures
 * wait for an idle moment and run in slices (see `captureSnapshot`).
 */
function useSnapshotCapture(
  id: string,
  name: string,
  ref: React.RefObject<HTMLElement | null>,
  ready: boolean,
) {
  const allowed = canSnapshot(name);
  const saveState = useAppSelector((s) => s.ui.saveState[id]);
  const homeOpen = useAppSelector((s) => s.ui.homeOpen);

  const schedule = React.useCallback(
    (delay: number, force = false) => {
      let cancelIdle: (() => void) | undefined;
      const timer = window.setTimeout(() => {
        cancelIdle = whenIdle(() => {
          if (ref.current) captureSnapshot(id, ref.current, { force });
        });
      }, delay);
      return () => {
        window.clearTimeout(timer);
        cancelIdle?.();
      };
    },
    [id, ref],
  );

  React.useEffect(() => {
    if (allowed && ready && !homeOpen) return schedule(FIRST_DELAY);
  }, [allowed, ready, homeOpen, schedule]);

  React.useEffect(() => {
    if (saveState === "saved") markSnapshotStale(id);
  }, [id, saveState]);

  React.useEffect(() => {
    if (allowed && ready && saveState === "saved" && !homeOpen) {
      return schedule(SAVE_DELAY);
    }
  }, [allowed, ready, saveState, homeOpen, schedule]);

  React.useEffect(() => {
    // Home's cards animate in: only picture again when the file changed
    // since its last picture (or has none yet).
    if (allowed && ready && homeOpen && !snapshotFresh(id)) {
      return schedule(HOME_DELAY, true);
    }
  }, [allowed, ready, homeOpen, schedule]);
}

/**
 * Renders nothing; it keeps the snapshot hook in its own tiny component. The
 * save state and Home being open re-render this empty component, not the
 * editor pane around it.
 */
export function SnapshotCapture({
  id,
  name,
  target,
  ready,
}: {
  id: string;
  name: string;
  target: React.RefObject<HTMLElement | null>;
  ready: boolean;
}) {
  useSnapshotCapture(id, name, target, ready);
  return null;
}
