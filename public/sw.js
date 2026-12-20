/*
 * Retires the offline service worker that earlier versions of Bento
 * installed. Browsers keep running an installed worker, and keep serving the
 * old build from its cache, until the server offers a different `/sw.js`.
 * This one takes over at once, deletes every cache the old worker made and
 * unregisters itself. Open tabs are not reloaded (unsaved Word / Excel / PDF
 * edits stay put); the next load comes from the network.
 *
 * Keep this file while old installs may still be around. Nothing registers
 * it any more.
 */
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      // Keep the voice model (`VOICE_MODEL_CACHE` in src/lib/voice-model-protocol.ts).
      await Promise.all(
        keys
          .filter((key) => key !== "bento-voice-model")
          .map((key) => caches.delete(key)),
      );
      await self.registration.unregister();
    })(),
  );
});
