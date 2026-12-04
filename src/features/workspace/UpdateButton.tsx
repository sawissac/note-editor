import { IconLoader2, IconRefresh } from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";
import { useRegisterSW } from "virtual:pwa-register/react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { saveAllOpenEditors } from "@/features/editors/pane-context";
import { registerAppUpdater } from "@/features/workspace/app-update";
import { enter, exit } from "@/lib/motion";

/** How often a long-open tab asks the server for a newer build. */
const CHECK_EVERY_MS = 30 * 60 * 1000;
/** Returning to the tab checks too, but at most this often. */
const MIN_CHECK_GAP_MS = 5 * 60 * 1000;

/**
 * Flushes every open editor, then reloads. Runs in each open tab once the
 * new service worker takes control, so no tab keeps running old code
 * against the new build's caches, and no edit is lost to the reload.
 */
async function saveAndReload() {
  try {
    await saveAllOpenEditors();
  } finally {
    window.location.reload();
  }
}

/**
 * Registers the offline service worker and, when a new version of the app
 * has been downloaded and is waiting, shows an "Update" button in the
 * status bar. Clicking it saves the open editors and switches every open
 * tab to the new version — no cache clearing needed. Ignored, the update
 * still applies the next time the app is launched.
 *
 * Checks for a new build on start, every 30 minutes, when the tab becomes
 * visible again (at most every 5 minutes) and when the network returns.
 * Also registers itself with `app-update.ts`, so the quick-open
 * "Update app" command can check on demand and apply the update.
 *
 * Mount once (it owns the worker registration). Renders nothing until an
 * update is waiting; nothing at all in `vite dev`, which has no worker.
 *
 * Test ids: `status-bar-update-button`.
 * CSS: `status-bar__update` (+ `--busy`), `status-bar__icon`
 * (+ `--spinning`) (`src/styles/status-bar.css`).
 */
export function UpdateButton() {
  const [updating, setUpdating] = React.useState(false);
  const lastCheck = React.useRef(0);
  const registration = React.useRef<ServiceWorkerRegistration | null>(null);

  const check = React.useCallback((force = false) => {
    const reg = registration.current;
    if (!reg || reg.installing || !navigator.onLine) return;
    const now = Date.now();
    if (!force && now - lastCheck.current < MIN_CHECK_GAP_MS) return;
    lastCheck.current = now;
    // A failed check (offline, server down) just waits for the next one.
    reg.update().catch(() => undefined);
  }, []);

  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      registration.current = reg ?? null;
      lastCheck.current = Date.now();
    },
    // Called in every open tab when the new worker takes over.
    onNeedReload: () => void saveAndReload(),
  });

  React.useEffect(() => {
    const timer = window.setInterval(() => check(true), CHECK_EVERY_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    const onOnline = () => check(true);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
    };
  }, [check]);

  const update = React.useCallback(async () => {
    setUpdating(true);
    try {
      // Save first: the reload that follows must not drop pending edits.
      await saveAllOpenEditors();
      await updateServiceWorker();
    } catch {
      setUpdating(false);
    }
  }, [updateServiceWorker]);

  // Lets the "Update app" command reach this worker.
  const waiting = React.useRef(needRefresh);
  waiting.current = needRefresh;
  React.useEffect(
    () =>
      registerAppUpdater({
        registration: () => registration.current,
        isWaiting: () => waiting.current,
        apply: update,
      }),
    [update],
  );

  return (
    <AnimatePresence initial={false}>
      {needRefresh ? (
        <m.span
          key="update"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0, transition: enter }}
          exit={{ opacity: 0, y: 4, transition: exit }}
        >
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="xs"
                data-testid="status-bar-update-button"
                aria-label="Update to the new version of Bento"
                disabled={updating}
                className={
                  updating
                    ? "status-bar__update status-bar__update--busy"
                    : "status-bar__update"
                }
                onClick={() => void update()}
              >
                {updating ? (
                  <IconLoader2
                    aria-hidden
                    className="status-bar__icon status-bar__icon--spinning"
                  />
                ) : (
                  <IconRefresh aria-hidden className="status-bar__icon" />
                )}
                {updating ? "Updating…" : "Update available"}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">
              A new version is ready. Your open files are saved, then the app
              reloads — in every open tab.
            </TooltipContent>
          </Tooltip>
        </m.span>
      ) : null}
    </AnimatePresence>
  );
}
