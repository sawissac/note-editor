import "./index.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";

import App from "@/App";
import { MotionProvider } from "@/components/motion-provider";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppCrash } from "@/features/workspace/AppCrash";
import { DesktopGate } from "@/features/workspace/DesktopGate";
import { NotAvailable } from "@/features/workspace/NotAvailable";
import { applyAppTheme, keepActiveThemeInSession } from "@/lib/color-themes";
import { isDesktopDevice, NOT_DESKTOP_QUERY } from "@/lib/desktop-only";
import { installLinkSync } from "@/lib/link-sync";
import { installKeymapSync } from "@/lib/keymap-sync";
import { installLogger } from "@/lib/logger-runtime";
import { installNoteLinkSync } from "@/lib/note-link-sync";
import { installTouchDrag } from "@/lib/touch-drag";
import { keepStorageInMemory } from "@/lib/storage";
import { installViewportReset } from "@/lib/viewport-reset";
import { createAppStore } from "@/store";
import { purgeExpiredTrash, seedWorkspace } from "@/store/actions";

/**
 * In production the entry stylesheet loads without blocking first paint
 * (see `nonBlockingEntryCss` in vite.config.ts). Resolve once it applies so
 * React never renders unstyled. Dev injects CSS from JS: no link, no wait.
 */
function appStylesReady(): Promise<void> {
  const link = document.querySelector<HTMLLinkElement>("link[data-app-css]");
  if (!link || link.media === "all") return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      link.media = "all";
      resolve();
    };
    link.addEventListener("load", done, { once: true });
    link.addEventListener("error", done, { once: true });
  });
}

/**
 * Keep the index.html boot splash on screen at least this long. Note: the
 * app (and so LCP) paints no earlier than this, which costs Lighthouse score.
 */
const MIN_SPLASH_MS = 2000;

/**
 * Earlier versions installed an offline service worker. Drop any that is
 * still registered and the caches it filled (`public/sw.js` does the same
 * from inside the worker, for tabs the old worker still serves).
 */
function retireServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  void navigator.serviceWorker
    .getRegistrations()
    .then((regs) => Promise.all(regs.map((reg) => reg.unregister())))
    .catch(() => undefined);
  if ("caches" in window) {
    void caches
      .keys()
      .then((keys) => Promise.all(keys.map((key) => caches.delete(key))))
      .catch(() => undefined);
  }
}

async function boot() {
  retireServiceWorker();

  // Dedicated landing page route: renders on all viewports immediately
  // without initializing the IndexedDB workspace store or 2s boot splash.
  if (/^\/welcome\/?$/.test(window.location.pathname)) {
    // The page's live preview runs the real editors on sample files: their
    // saves, and a `.theme` applied there, stay in this page load only.
    keepStorageInMemory();
    keepActiveThemeInSession();
    applyAppTheme();
    const [{ WelcomePage }] = await Promise.all([
      import("@/features/welcome/WelcomePage"),
      appStylesReady(),
    ]);
    createRoot(document.getElementById("root")!).render(
      <StrictMode>
        <ErrorBoundary fallback={(error) => <AppCrash error={error} />}>
          <MotionProvider>
            <TooltipProvider>
              <WelcomePage />
            </TooltipProvider>
          </MotionProvider>
        </ErrorBoundary>
      </StrictMode>,
    );
    return;
  }

  // Phones, tablets and narrow windows get a "not available" screen; nothing else loads.
  if (!isDesktopDevice()) {
    applyAppTheme();
    await appStylesReady();
    createRoot(document.getElementById("root")!).render(
      <StrictMode>
        <NotAvailable />
      </StrictMode>,
    );
    // The app never loaded here; once the window qualifies as a desktop
    // (resized, or DevTools emulation turned off), boot it from scratch.
    window.matchMedia(NOT_DESKTOP_QUERY).addEventListener("change", (event) => {
      if (!event.matches) window.location.reload();
    });
    return;
  }

  // Timer starts now so store + CSS loading run in parallel, not after it.
  const splashDone = new Promise((resolve) =>
    setTimeout(resolve, MIN_SPLASH_MS),
  );
  applyAppTheme();
  // Long-press-and-move drags rows, tabs and cards on touch screens.
  installTouchDrag();
  // iPadOS leaves the page scrolled after the keyboard closes; undo that.
  installViewportReset();
  const { store, isFirstRun } = await createAppStore();
  if (isFirstRun) await store.dispatch(seedWorkspace());
  // Trash entries older than 30 days are deleted for good.
  void store.dispatch(purgeExpiredTrash());
  // `.link` files re-write their targets whenever their source changes.
  installLinkSync(store);
  // `.logger` files append what the user does to their `.log` file.
  installLogger(store);
  // `app.keymap` rebinds the global shortcuts.
  installKeymapSync(store);
  // Markdown links to a file follow it when it is renamed or moved.
  installNoteLinkSync(store);
  await Promise.all([appStylesReady(), splashDone]);

  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      {/* Without a root boundary a render error unmounts the whole app and
          leaves a blank window (the desktop app has no address bar to
          reload from). The store lives outside it, so "Try again" keeps
          every open tab. */}
      <ErrorBoundary
        fallback={(error, reset) => <AppCrash error={error} reset={reset} />}
      >
        <Provider store={store}>
          <MotionProvider>
            <TooltipProvider>
              <DesktopGate>
                <App />
              </DesktopGate>
            </TooltipProvider>
          </MotionProvider>
        </Provider>
      </ErrorBoundary>
    </StrictMode>,
  );
}

/** A boot step failed (storage, a chunk): show it instead of a stuck splash. */
function showBootError(error: unknown) {
  console.error("[boot]", error);
  const root = document.getElementById("root")!;
  root.replaceChildren();
  createRoot(root).render(
    <StrictMode>
      <AppCrash error={error} />
    </StrictMode>,
  );
}

boot().catch(showBootError);
