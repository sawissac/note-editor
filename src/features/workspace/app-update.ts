/**
 * Bridge between the service worker that `UpdateButton` owns and code
 * outside React (the quick-open `:` commands). `UpdateButton` registers its
 * handlers here on mount; `updateApp()` uses them.
 */

export type AppUpdater = {
  /** The worker registration, once the browser has it. */
  registration: () => ServiceWorkerRegistration | null;
  /** True while a downloaded version waits to take over. */
  isWaiting: () => boolean;
  /** Saves open editors and switches every tab to the waiting version. */
  apply: () => Promise<void>;
};

export type UpdateResult =
  | "updating"
  | "up-to-date"
  | "offline"
  | "unavailable"
  | "failed";

let updater: AppUpdater | null = null;

/** Called by `UpdateButton`; returns the unregister function. */
export function registerAppUpdater(next: AppUpdater): () => void {
  updater = next;
  return () => {
    if (updater === next) updater = null;
  };
}

/** True while a new version is downloaded and waiting. */
export function isAppUpdateWaiting(): boolean {
  return updater?.isWaiting() ?? false;
}

/** Resolves once `worker` finishes installing (true) or is discarded. */
function installed(worker: ServiceWorker): Promise<boolean> {
  return new Promise((resolve) => {
    const settle = () => {
      if (worker.state === "redundant") resolve(false);
      else if (worker.state !== "installing") resolve(true);
      else return;
      worker.removeEventListener("statechange", settle);
    };
    worker.addEventListener("statechange", settle);
    settle();
  });
}

/**
 * "Update app": applies a waiting version right away; otherwise asks the
 * server for a newer build and, if one exists, waits for it to download and
 * applies it. Applying saves open editors, then reloads every open tab.
 */
export async function updateApp(): Promise<UpdateResult> {
  const reg = updater?.registration();
  if (!updater || !reg) return "unavailable";
  if (updater.isWaiting() || reg.waiting) {
    await updater.apply();
    return "updating";
  }
  if (!navigator.onLine) return "offline";
  try {
    await reg.update();
  } catch {
    return "failed";
  }
  const incoming = reg.installing ?? reg.waiting;
  if (!incoming) return "up-to-date";
  if (!(await installed(incoming))) return "failed";
  await updater.apply();
  return "updating";
}
