/**
 * Cloudflare Worker entry. Runs only for `/api/*` (wrangler.jsonc →
 * assets.run_worker_first); every other path is served straight from the
 * static assets in ./dist without waking the Worker.
 *
 * Typed with the standard Web APIs (no @cloudflare/workers-types): only the
 * two Worker-specific shapes used here are declared below.
 */
import { handleFrame } from "./frame";
import { handlePreview } from "./preview";

type Env = {
  ASSETS: { fetch(request: Request): Promise<Response> };
};

type Ctx = { waitUntil(promise: Promise<unknown>): void };

type Handler = (request: Request) => Promise<Response>;

/** What each `/api/*` path runs. */
const ROUTES: Partial<Record<string, Handler>> = {
  "/api/preview": handlePreview,
  "/api/frame": handleFrame,
};

const API_CACHE = "bento-preview";

/**
 * Answers are cached at the edge (Cache API, per data center) for as long as
 * their own `cache-control` says.
 */
async function cached(request: Request, handle: Handler, ctx: Ctx) {
  const cache = await caches.open(API_CACHE);
  const key = new Request(new URL(request.url).href, { method: "GET" });
  const hit = await cache.match(key);
  if (hit) return hit;
  const response = await handle(request);
  if (response.ok) ctx.waitUntil(cache.put(key, response.clone()));
  return response;
}

export default {
  async fetch(request: Request, env: Env, ctx: Ctx): Promise<Response> {
    const { pathname } = new URL(request.url);
    const handle = ROUTES[pathname];
    if (handle) {
      // Same-origin check first so a cached answer is not handed out to
      // other sites either.
      const site = request.headers.get("sec-fetch-site");
      if (request.method === "GET" && (!site || site === "same-origin" || site === "none")) {
        return cached(request, handle, ctx);
      }
      return handle(request);
    }
    if (pathname.startsWith("/api/")) {
      return new Response("Not found", { status: 404 });
    }
    return env.ASSETS.fetch(request);
  },
};
