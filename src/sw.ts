/// <reference lib="webworker" />
/**
 * Offline service worker, built by vite-plugin-pwa (`injectManifest`), which
 * swaps `self.__WB_MANIFEST` for the list of every build file.
 *
 * - Precaches the whole build, so any editor opens offline.
 * - Reports install progress to open tabs ({@link SW_PROGRESS}); the status
 *   bar shows it as "Downloading update 42%".
 * - Waits after install until the page sends `SKIP_WAITING` (the "Update
 *   available" button), so an open editor is never swapped mid-edit.
 * - Caches Google Fonts and jsDelivr assets the first time they load online.
 */
import type { WorkboxPlugin } from "workbox-core";
import { CacheableResponsePlugin } from "workbox-cacheable-response";
import { ExpirationPlugin } from "workbox-expiration";
import {
  addPlugins,
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  type PrecacheEntry,
  precacheAndRoute,
} from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";
import { CacheFirst, StaleWhileRevalidate } from "workbox-strategies";

import { SW_PROGRESS, type SwProgressMessage } from "./lib/sw-messages";

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<PrecacheEntry | string>;
};

const manifest = self.__WB_MANIFEST;
const total = new Set(
  manifest.map((entry) => (typeof entry === "string" ? entry : entry.url)),
).size;

let done = 0;
let lastPercent = -1;

/** Posts progress to every tab, at most once per whole percent. */
async function reportProgress() {
  const percent = total > 0 ? Math.floor((done / total) * 100) : 100;
  if (percent === lastPercent) return;
  lastPercent = percent;
  const message: SwProgressMessage = { type: SW_PROGRESS, done, total };
  const tabs = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  for (const tab of tabs) tab.postMessage(message);
}

/** Counts each precache entry as the install loop finishes it. */
const progressPlugin: WorkboxPlugin = {
  async handlerDidComplete({ event }) {
    if (event.type !== "install") return;
    done += 1;
    // Awaited: the install loop is sequential, so messages stay in order.
    await reportProgress();
  },
};

self.addEventListener("install", () => {
  done = 0;
  lastPercent = -1;
  void reportProgress();
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") void self.skipWaiting();
});

addPlugins([progressPlugin]);
precacheAndRoute(manifest);
cleanupOutdatedCaches();

registerRoute(
  new NavigationRoute(createHandlerBoundToURL("index.html"), {
    denylist: [/^\/(robots\.txt|sitemap\.xml)$/, /^\/api\//],
  }),
);

registerRoute(
  ({ url }) => url.origin === "https://fonts.googleapis.com",
  new StaleWhileRevalidate({ cacheName: "google-fonts-css" }),
);
registerRoute(
  ({ url }) => url.origin === "https://fonts.gstatic.com",
  new CacheFirst({
    cacheName: "google-fonts-files",
    plugins: [
      new ExpirationPlugin({
        maxEntries: 30,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  }),
);
registerRoute(
  ({ url }) => url.origin === "https://cdn.jsdelivr.net",
  new CacheFirst({
    cacheName: "cdn-assets",
    plugins: [
      new ExpirationPlugin({
        maxEntries: 100,
        maxAgeSeconds: 60 * 60 * 24 * 30,
      }),
      new CacheableResponsePlugin({ statuses: [0, 200] }),
    ],
  }),
);
