/**
 * Cloudflare Worker entry. Runs only for `/api/*` (wrangler.jsonc →
 * assets.run_worker_first); every other path is served straight from the
 * static assets in ./dist without waking the Worker.
 *
 * Typed with the standard Web APIs (no @cloudflare/workers-types): only the
 * two Worker-specific shapes used here are declared below.
 */
import { handlePreview } from "./preview";

type Env = {
  ASSETS: { fetch(request: Request): Promise<Response> };
};

type Ctx = { waitUntil(promise: Promise<unknown>): void };

const PREVIEW_CACHE = "bento-preview";

/** Previews are cached at the edge for a day (Cache API, per data center). */
async function cachedPreview(request: Request, ctx: Ctx) {
  const cache = await caches.open(PREVIEW_CACHE);
  const key = new Request(new URL(request.url).href, { method: "GET" });
  const hit = await cache.match(key);
  if (hit) return hit;
  const response = await handlePreview(request);
  if (response.ok) ctx.waitUntil(cache.put(key, response.clone()));
  return response;
}

export default {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/preview") {
      // Same-origin check first so a cached answer is not handed out to
      // other sites either.
      const site = request.headers.get("sec-fetch-site");
      if (request.method === "GET" && (!site || site === "same-origin" || site === "none")) {
        return cachedPreview(request, ctx);
      }
      return handlePreview(request);
    }
    if (pathname.startsWith("/api/")) {
      return new Response("Not found", { status: 404 });
    }
    return env.ASSETS.fetch(request);
  },
};
