/**
 * `GET /api/preview?url=…` — website preview for `.bookmark` files.
 *
 * Fetches the page server-side (a browser page cannot read other sites' HTML
 * because of CORS) and reads its Open Graph / Twitter / meta tags with
 * htmlparser2. Only the <head> is parsed: reading stops at </head>, <body>,
 * or MAX_BYTES, whichever comes first.
 *
 * Runtime-agnostic (fetch, URL, TextDecoder only), so the same handler runs
 * in the Cloudflare Worker (worker/index.ts) and in the Vite dev server
 * (vite.config.ts → bentoPreviewApi).
 *
 * Safeguards: http(s) only, default ports only, no localhost / private /
 * link-local hosts (checked on every redirect hop), HTML responses only,
 * size and time caps, same-origin callers only.
 */
import { Parser } from "htmlparser2";

export type PreviewAnswer = {
  title: string;
  description: string;
  image: string;
  logo: string;
  siteName: string;
};

const MAX_BYTES = 1024 * 1024;
const TIMEOUT_MS = 8000;
const MAX_REDIRECTS = 5;
const USER_AGENT =
  "Mozilla/5.0 (compatible; BentoPreview/1.0; +https://note.wauxstudio.men)";

class PreviewError extends Error {
  constructor(
    message: string,
    readonly status = 422,
  ) {
    super(message);
  }
}

/** `maxAge`: how long browsers and the edge may keep the answer, in seconds. */
export const json = (body: unknown, status = 200, maxAge = 0) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": maxAge ? `public, max-age=${maxAge}` : "no-store",
      "x-content-type-options": "nosniff",
    },
  });

/* ── Address checks ─────────────────────────────────────────────────── */

function privateIpv4(host: string) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
  if (!m) return false;
  const [a, b] = [Number(m[1]), Number(m[2])];
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
    (a === 169 && b === 254) || // link-local, cloud metadata
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224 // multicast, reserved, broadcast
  );
}

function privateIpv6(host: string) {
  if (!host.startsWith("[")) return false;
  const ip = host.slice(1, -1).toLowerCase();
  if (ip === "::" || ip === "::1") return true;
  // IPv4-mapped (::ffff:a.b.c.d or ::ffff:7f00:1) — judge the IPv4 part.
  const mapped = /^::ffff:(.+)$/.exec(ip);
  if (mapped) {
    const rest = mapped[1];
    if (rest.includes(".")) return privateIpv4(rest);
    const [hi, lo] = rest.split(":").map((p) => parseInt(p, 16));
    return privateIpv4(
      [hi >> 8, hi & 255, lo >> 8, lo & 255].join("."),
    );
  }
  return /^(f[cd]|fe[89ab]|ff)/.test(ip); // unique-local, link-local, multicast
}

/** Throws unless `raw` is a public http(s) address worth fetching. */
export function checkTarget(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new PreviewError("That is not a valid web address.", 400);
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new PreviewError("Only http and https addresses have previews.", 400);
  }
  if (url.username || url.password) {
    throw new PreviewError("Addresses with a login cannot be previewed.", 400);
  }
  if (url.port) {
    throw new PreviewError("Addresses with a custom port cannot be previewed.", 400);
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (
    !host.includes(".") ||
    host === "localhost" ||
    /\.(localhost|local|internal|home\.arpa|lan)$/.test(host) ||
    privateIpv4(host) ||
    privateIpv6(host)
  ) {
    throw new PreviewError("Private or local addresses cannot be previewed.", 400);
  }
  url.hash = "";
  return url;
}

/* ── Fetching ───────────────────────────────────────────────────────── */

async function fetchPage(start: URL, signal: AbortSignal) {
  let url = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    let response: Response;
    try {
      response = await fetch(url.href, {
        redirect: "manual",
        signal,
        headers: {
          "user-agent": USER_AGENT,
          accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
          "accept-language": "en;q=0.9,*;q=0.5",
        },
      });
    } catch (error) {
      if (signal.aborted) throw new PreviewError("The site took too long to answer.", 504);
      throw new PreviewError("The site could not be reached.", 502);
    }
    const location = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && location) {
      await response.body?.cancel();
      url = checkTarget(new URL(location, url).href);
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new PreviewError(`The site answered ${response.status}.`, 502);
    }
    const type = response.headers.get("content-type") ?? "";
    if (type && !/text\/html|application\/xhtml\+xml/i.test(type)) {
      await response.body?.cancel();
      throw new PreviewError("That address is not a web page.");
    }
    return { response, url };
  }
  throw new PreviewError("The site redirected too many times.", 502);
}

function charsetOf(type: string | null) {
  const m = /charset=["']?([\w-]+)/i.exec(type ?? "");
  try {
    return new TextDecoder(m?.[1] ?? "utf-8");
  } catch {
    return new TextDecoder("utf-8");
  }
}

/* ── Parsing ────────────────────────────────────────────────────────── */

type Found = {
  meta: Map<string, string>;
  title: string;
  icons: { rel: string; href: string; sizes: string }[];
};

async function readHead(response: Response): Promise<Found> {
  const found: Found = { meta: new Map(), title: "", icons: [] };
  let inTitle = false;
  let done = false;
  const parser = new Parser(
    {
      onopentag(name, attrs) {
        if (name === "body") done = true;
        else if (name === "title") inTitle = true;
        else if (name === "meta") {
          const key = (attrs.property || attrs.name || attrs.itemprop || "")
            .trim()
            .toLowerCase();
          const value = (attrs.content ?? "").trim();
          // First one wins, like browsers and scrapers do.
          if (key && value && !found.meta.has(key)) found.meta.set(key, value);
        } else if (name === "link" && attrs.href) {
          const rel = (attrs.rel ?? "").toLowerCase();
          if (/\bicon\b|apple-touch-icon/.test(rel)) {
            found.icons.push({ rel, href: attrs.href, sizes: attrs.sizes ?? "" });
          }
        }
      },
      ontext(text) {
        if (inTitle && found.title.length < 500) found.title += text;
      },
      onclosetag(name) {
        if (name === "title") inTitle = false;
        else if (name === "head") done = true;
      },
    },
    { decodeEntities: true, lowerCaseTags: true, lowerCaseAttributeNames: true },
  );

  const reader = response.body?.getReader();
  if (!reader) return found;
  const decoder = charsetOf(response.headers.get("content-type"));
  let bytes = 0;
  try {
    while (!done && bytes < MAX_BYTES) {
      const { value, done: ended } = await reader.read();
      if (ended) break;
      bytes += value.byteLength;
      parser.write(decoder.decode(value, { stream: true }));
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  parser.end();
  return found;
}

const clean = (value: string | undefined, max: number) =>
  (value ?? "").replace(/\s+/g, " ").trim().slice(0, max);

function absolute(href: string | undefined, base: URL) {
  if (!href) return "";
  try {
    const url = new URL(href.trim(), base);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function pickIcon(found: Found, base: URL) {
  const size = (s: string) => Number(/(\d+)x\d+/.exec(s)?.[1] ?? 0);
  // Prefer the largest icon up to 256px; apple-touch-icons are usually 180px.
  const ranked = [...found.icons].sort((a, b) => {
    const sa = Math.min(size(a.sizes) || (a.rel.includes("apple") ? 180 : 32), 256);
    const sb = Math.min(size(b.sizes) || (b.rel.includes("apple") ? 180 : 32), 256);
    return sb - sa;
  });
  return absolute(ranked[0]?.href, base) || new URL("/favicon.ico", base).href;
}

function toAnswer(found: Found, base: URL): PreviewAnswer {
  const m = (...keys: string[]) =>
    keys.map((k) => found.meta.get(k)).find(Boolean);
  return {
    title: clean(m("og:title", "twitter:title") || found.title, 300),
    description: clean(
      m("og:description", "twitter:description", "description"),
      1000,
    ),
    image: absolute(
      m("og:image:secure_url", "og:image", "og:image:url", "twitter:image", "twitter:image:src"),
      base,
    ),
    logo: pickIcon(found, base),
    siteName: clean(
      m("og:site_name", "application-name", "apple-mobile-web-app-title") ||
        base.hostname.replace(/^www\./, ""),
      120,
    ),
  };
}

/* ── Handler ────────────────────────────────────────────────────────── */

/** Previews are kept for a day. */
const PREVIEW_MAX_AGE = 86_400;

/**
 * The shared half of every `/api/*?url=…` route: fetches the page `url`
 * names, with the safeguards above, and answers with what `read` makes of it.
 * Failures become `{ error }` with a sentence for the user.
 */
export async function answerAboutPage(
  request: Request,
  read: (page: { response: Response; url: URL }) => Promise<Response>,
): Promise<Response> {
  if (request.method !== "GET") {
    return json({ error: "Method not allowed." }, 405);
  }
  // Browsers send Sec-Fetch-Site; refuse other sites' pages using this as a
  // free scraping proxy. Tools without the header (curl) still pass.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") {
    return json({ error: "Forbidden." }, 403);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const target = checkTarget(
      new URL(request.url).searchParams.get("url") ?? "",
    );
    return await read(await fetchPage(target, controller.signal));
  } catch (error) {
    if (error instanceof PreviewError) {
      return json({ error: error.message }, error.status);
    }
    if (controller.signal.aborted) {
      return json({ error: "The site took too long to answer." }, 504);
    }
    return json({ error: "The preview could not be read." }, 500);
  } finally {
    clearTimeout(timer);
  }
}

export function handlePreview(request: Request): Promise<Response> {
  return answerAboutPage(request, async ({ response, url }) => {
    const found = await readHead(response);
    return json(toAnswer(found, url), 200, PREVIEW_MAX_AGE);
  });
}
