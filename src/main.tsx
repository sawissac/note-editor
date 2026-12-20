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
import { OPEN_APP_PARAM } from "@/lib/open-app";
import { VOICE_MODEL_CACHE } from "@/lib/voice-model-protocol";
import { createAppStore } from "@/store";
import { purgeExpiredTrash } from "@/store/actions";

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
 * from inside the worker, for tabs the old worker still serves). The voice
 * model's cache stays: it is a ~249 MB download.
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
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== VOICE_MODEL_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .catch(() => undefined);
  }
}

/** Set for the tab's session once the visitor presses "Open Bento", so a
 *  reload keeps them in the app instead of the landing page. */
const ENTERED_KEY = "bento:entered";

/**
 * The landing page is the default screen: `/` shows it until the visitor
 * presses "Open Bento" (a link to `/?app`, see src/lib/open-app.ts),
 * which boots the workspace and remembers that for the rest of the tab's
 * session.
 * `/welcome` always shows it; the desktop app (Electron) never does.
 */
function shouldShowWelcome(): boolean {
  const { pathname, search, hash } = window.location;
  if (/^\/welcome\/?$/.test(pathname)) return true;
  if (/\bElectron\//.test(navigator.userAgent)) return false;
  const params = new URLSearchParams(search);
  if (params.has(OPEN_APP_PARAM)) {
    try {
      sessionStorage.setItem(ENTERED_KEY, "1");
    } catch {
      // Storage blocked: the app still opens for this load.
    }
    params.delete(OPEN_APP_PARAM);
    const query = params.toString();
    window.history.replaceState(
      null,
      "",
      `${pathname}${query ? `?${query}` : ""}${hash}`,
    );
    return false;
  }
  try {
    return sessionStorage.getItem(ENTERED_KEY) !== "1";
  } catch {
    return true;
  }
}

async function boot() {
  retireServiceWorker();

  // Landing page (the default screen, see shouldShowWelcome): renders on
  // all viewports immediately without initializing the IndexedDB
  // workspace store or 2s boot splash.
  if (shouldShowWelcome()) {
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
  // First run starts empty: the landing page already introduces Bento, so
  // no Welcome.md is seeded.
  const { store } = await createAppStore();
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
