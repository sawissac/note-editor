import { IconDownload, IconLoader2, IconRefresh } from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";
import { useRegisterSW } from "virtual:pwa-register/react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { saveAllOpenEditors } from "@/features/editors/pane-context";
import { registerAppUpdater } from "@/features/workspace/app-update";
import { enter, exit } from "@/lib/motion";
import { isSwProgress } from "@/lib/sw-messages";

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

/** Files of a new version in the offline cache so far; total 0 = not known yet. */
type Download = { done: number; total: number };

/**
 * Tracks a new version downloading for `reg`: null when none is. Only an
 * update to a running app counts — the very first install (no worker in
 * control yet) just makes the app work offline and shows nothing.
 */
function useUpdateDownload(reg: ServiceWorkerRegistration | null) {
  const [download, setDownload] = React.useState<Download | null>(null);

  React.useEffect(() => {
    if (!reg || !("serviceWorker" in navigator)) return;
    const container = navigator.serviceWorker;
    const isUpdate = () => container.controller !== null;
    const watched = new Set<ServiceWorker>();

    const onState = (event: Event) => {
      const worker = event.target as ServiceWorker;
      if (worker.state === "installing") return;
      worker.removeEventListener("statechange", onState);
      watched.delete(worker);
      setDownload(null);
    };
    const watch = () => {
      const worker = reg.installing;
      if (!worker || !isUpdate() || watched.has(worker)) return;
      watched.add(worker);
      worker.addEventListener("statechange", onState);
      setDownload((d) => d ?? { done: 0, total: 0 });
    };
    const onMessage = (event: MessageEvent) => {
      // A late message after install finished must not bring the bar back.
      if (!isSwProgress(event.data) || !reg.installing || !isUpdate()) return;
      const { done, total } = event.data;
      watch();
      setDownload((d) =>
        d && d.total === total && d.done > done ? d : { done, total },
      );
    };

    reg.addEventListener("updatefound", watch);
    container.addEventListener("message", onMessage);
    container.startMessages();
    watch();
    return () => {
      reg.removeEventListener("updatefound", watch);
      container.removeEventListener("message", onMessage);
      for (const worker of watched)
        worker.removeEventListener("statechange", onState);
    };
  }, [reg]);

  return download;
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
 * While a new version downloads, shows "Downloading update" with a
 * progress bar and percentage (files cached of the new build; unchanged
 * files count at once, so it starts part-way and climbs).
 *
 * Mount once (it owns the worker registration). Renders nothing until an
 * update is downloading or waiting; nothing at all in `vite dev`, which has
 * no worker.
 *
 * Test ids: `status-bar-update-button`, `status-bar-update-progress`.
 * CSS: `status-bar__update` (+ `--busy`), `status-bar__download`,
 * `status-bar__download-label`, `status-bar__download-value`,
 * `status-bar__progress`, `status-bar__icon` (+ `--spinning`)
 * (`src/styles/status-bar.css`).
 */
export function UpdateButton() {
  const [updating, setUpdating] = React.useState(false);
  const lastCheck = React.useRef(0);
  const registration = React.useRef<ServiceWorkerRegistration | null>(null);
  const [reg, setReg] = React.useState<ServiceWorkerRegistration | null>(null);
  const download = useUpdateDownload(reg);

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
      setReg(reg ?? null);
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

  const percent =
    download && download.total > 0
      ? Math.min(100, Math.floor((download.done / download.total) * 100))
      : null;

  return (
    <AnimatePresence initial={false} mode="wait">
      {!needRefresh && download ? (
        <m.span
          key="download"
          className="status-bar__download"
          data-testid="status-bar-update-progress"
          title="A new version of Bento is downloading. Keep working — you can switch to it when it's ready."
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0, transition: enter }}
          exit={{ opacity: 0, y: 4, transition: exit }}
        >
          <IconDownload aria-hidden className="status-bar__icon" />
          <span className="status-bar__download-label">Downloading update</span>
          <Progress
            size="sm"
            value={percent}
            aria-label="Update download progress"
            className="status-bar__progress"
          />
          <span className="status-bar__download-value">
            {percent === null ? "…" : `${percent}%`}
          </span>
        </m.span>
      ) : needRefresh ? (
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
