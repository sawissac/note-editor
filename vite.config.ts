import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type HtmlTagDescriptor, type Plugin } from "vite";

const APP_NAME = "Bento";
const APP_DESCRIPTION =
  "Write Markdown notes and edit Word, Excel, PDF and CSV files right in your browser. Kanban, calendar, SQL and more. Free, local-first, no account.";

/**
 * Head of the `/welcome` landing page. Crawlers and link-preview bots don't
 * run JS, so the page ships as its own `welcome.html` (written from the built
 * index.html by `bento-seo`) with these tags; Cloudflare's assets serve it at
 * `/welcome`. Keep `title` in step with PAGE_TITLE in
 * src/features/welcome/WelcomePage.tsx. Description ≤ 160 chars.
 */
const WELCOME_PAGE = {
  file: "welcome.html",
  path: "/welcome",
  title: "Bento — Your whole desk in one tab",
  description:
    "Markdown notes, Word, Excel, PDFs, slides, diagrams and SQL in one local-first workspace. 30+ editors that save to your browser. Free, no account.",
  socialTitle: "Bento — Your whole desk, packed in one tab",
  socialDescription:
    "A local-first workspace with 30+ editors — Markdown, Word, Excel, PDF, slides, diagrams and SQL — that save to your browser. Free, no account.",
  /** 1200 × 630 PNG, like og-image.png (index.html declares the size/type). */
  image: "/og-welcome.png",
  imageAlt:
    "Bento: “Your whole desk, packed in one tab” beside a sample workspace with a file tree, tabs and a Markdown note",
} as const;

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** `<meta name|property="key" content="…">`, single- or multi-line, self-closed or not. */
const metaPattern = (attr: "name" | "property", key: string) =>
  new RegExp(`<meta\\s+${attr}="${escapeRegExp(key)}"\\s+content="[^"]*"\\s*/?>`);

/**
 * Replaces the one tag `pattern` matches. Throws when it is missing or
 * repeated, so an edited index.html fails the build instead of shipping
 * welcome.html with the home page's link preview.
 */
function replaceOnce(html: string, pattern: RegExp, replacement: string, what: string): string {
  const found = html.match(new RegExp(pattern.source, "g"))?.length ?? 0;
  if (found !== 1) {
    throw new Error(`bento-seo: expected one ${what} in index.html, found ${found}`);
  }
  return html.replace(pattern, () => replacement);
}

/** Date the site content last changed (last commit), never "now" — a build
 * date would mark the sitemap as changed on every deploy. */
function lastModified(): string | undefined {
  try {
    return execSync("git log -1 --format=%cI", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim()
      .slice(0, 10) || undefined;
  } catch {
    return undefined;
  }
}

/**
 * SEO for the SPA shell: absolute canonical / og:url / og:image, JSON-LD,
 * noindex on non-production deploys, and robots.txt + sitemap.xml at build.
 * After the bundle is written it also writes `welcome.html`: the final
 * index.html (same scripts, CSS and splash) with the /welcome head swapped in.
 *
 * Production domain comes from SITE_URL (env or .env file), falling back to
 * Vercel's VERCEL_PROJECT_PRODUCTION_URL. Without one, absolute-URL tags and
 * the sitemap are skipped — link previews need absolute image URLs.
 */
function bentoSeo(siteUrl: string | undefined, indexable: boolean): Plugin {
  const abs = (p: string) => (siteUrl ? new URL(p, siteUrl).href : p);
  const meta = (attrs: Record<string, string>): HtmlTagDescriptor => ({
    tag: "meta",
    attrs,
    injectTo: "head",
  });

  const tag = (attr: "name" | "property", key: string, value: string) =>
    `<meta ${attr}="${key}" content="${escapeHtml(value)}" />`;

  /** The built index.html with the /welcome page's head. */
  function welcomeHtml(html: string): string {
    const page = WELCOME_PAGE;
    const image = abs(page.image);
    let out = replaceOnce(
      html,
      /<title>[^<]*<\/title>/,
      `<title>${escapeHtml(page.title)}</title>`,
      "<title>",
    );
    const metas: Array<[attr: "name" | "property", key: string, value: string, extra?: string]> = [
      ["name", "description", page.description],
      ["property", "og:title", page.socialTitle],
      ["property", "og:description", page.socialDescription],
      ["property", "og:image", image],
      ["property", "og:image:alt", page.imageAlt],
      ["name", "twitter:title", page.socialTitle],
      ["name", "twitter:description", page.socialDescription],
      // X reads its own alt text; index.html has none to replace, so it rides along.
      ["name", "twitter:image", image, tag("name", "twitter:image:alt", page.imageAlt)],
    ];
    for (const [attr, key, value, extra] of metas) {
      const replacement = tag(attr, key, value) + (extra ? `\n    ${extra}` : "");
      out = replaceOnce(out, metaPattern(attr, key), replacement, `${key} meta`);
    }
    if (siteUrl) {
      out = replaceOnce(
        out,
        /<link rel="canonical" href="[^"]*"\s*\/?>/,
        `<link rel="canonical" href="${abs(page.path)}" />`,
        "canonical link",
      );
      out = replaceOnce(out, metaPattern("property", "og:url"), tag("property", "og:url", abs(page.path)), "og:url meta");
    }
    return out;
  }

  return {
    name: "bento-seo",
    transformIndexHtml() {
      const ogImage = abs("/og-image.png");
      const tags: HtmlTagDescriptor[] = [
        meta({ property: "og:image", content: ogImage }),
        meta({ name: "twitter:image", content: ogImage }),
      ];
      if (siteUrl) {
        tags.push(
          { tag: "link", attrs: { rel: "canonical", href: abs("/") }, injectTo: "head" },
          meta({ property: "og:url", content: abs("/") }),
        );
      }
      if (!indexable) tags.push(meta({ name: "robots", content: "noindex, nofollow" }));

      const jsonLd = {
        "@context": "https://schema.org",
        "@type": "WebApplication",
        name: APP_NAME,
        description: APP_DESCRIPTION,
        ...(siteUrl ? { url: abs("/") } : {}),
        image: ogImage,
        applicationCategory: "ProductivityApplication",
        operatingSystem: "Any (web browser)",
        browserRequirements: "Requires JavaScript and IndexedDB",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        featureList: [
          "Markdown editor",
          "Word (.docx) editor",
          "Excel (.xlsx) editor",
          "PDF editor and viewer",
          "CSV table viewer",
          "Kanban boards and calendars",
          "SQL on in-browser SQLite",
          "Regex tester, diff, JSON / YAML / TOML tools",
          "Local-first storage in the browser",
        ],
      };
      tags.push({
        tag: "script",
        attrs: { type: "application/ld+json" },
        // Escape "<" so content can never close the script tag early.
        children: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        injectTo: "head",
      });
      return tags;
    },
    writeBundle(options, bundle) {
      const index = bundle["index.html"];
      if (!index || index.type !== "asset") return;
      const html =
        typeof index.source === "string" ? index.source : new TextDecoder().decode(index.source);
      const dir = options.dir ?? path.dirname(options.file ?? "dist/index.html");
      writeFileSync(path.join(dir, WELCOME_PAGE.file), welcomeHtml(html));
    },
    generateBundle() {
      // Never Disallow here: a noindex page must stay crawlable for the
      // noindex to be seen, and icons / og-image must stay fetchable.
      const robots = ["User-agent: *", "Allow: /"];
      if (siteUrl && indexable) robots.push("", `Sitemap: ${abs("/sitemap.xml")}`);
      this.emitFile({ type: "asset", fileName: "robots.txt", source: robots.join("\n") + "\n" });

      if (siteUrl && indexable) {
        const lastmod = lastModified();
        const sitemap = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          "  <url>",
          `    <loc>${abs("/")}</loc>`,
          ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
          "  </url>",
          "  <url>",
          `    <loc>${abs("/welcome")}</loc>`,
          ...(lastmod ? [`    <lastmod>${lastmod}</lastmod>`] : []),
          "  </url>",
          "</urlset>",
          "",
        ].join("\n");
        this.emitFile({ type: "asset", fileName: "sitemap.xml", source: sitemap });
      }
    },
  };
}

/**
 * The entry stylesheet stops blocking first paint: the boot splash is styled
 * inline in index.html, so it can paint as soon as the HTML arrives (FCP)
 * while the app CSS downloads. `media="print"` makes the browser fetch it
 * without blocking; onload flips it to `all`. main.tsx waits for that before
 * React renders, so the app never paints unstyled.
 */
function nonBlockingEntryCss(): Plugin {
  return {
    name: "bento-non-blocking-css",
    apply: "build",
    transformIndexHtml: {
      order: "post",
      handler: (html) =>
        html.replace(
          /<link rel="stylesheet" crossorigin href="(\/assets\/index-[^"]+\.css)">/,
          `<link rel="stylesheet" crossorigin href="$1" media="print" onload="this.media='all'" data-app-css>` +
            `<noscript><link rel="stylesheet" href="$1"></noscript>`,
        ),
    },
  };
}

/**
 * `pnpm dev` has no Worker, so the dev server answers `/api/preview` and
 * `/api/frame` itself with the same handlers the Worker uses
 * (worker/preview.ts, worker/frame.ts — plain Web APIs, so they run under
 * Node as well).
 */
function bentoPreviewApi(): Plugin {
  return {
    name: "bento-preview-api",
    apply: "serve",
    configureServer(server) {
      const serve = (
        route: string,
        load: () => Promise<(request: Request) => Promise<Response>>,
      ) =>
        server.middlewares.use(route, async (req, res) => {
          try {
            const handle = await load();
            const headers = new Headers();
            for (const [key, value] of Object.entries(req.headers)) {
              if (typeof value === "string") headers.set(key, value);
            }
            const url = new URL(req.originalUrl ?? req.url ?? "/", "http://localhost");
            const response = await handle(
              new Request(url, { method: req.method, headers }),
            );
            res.statusCode = response.status;
            response.headers.forEach((value, key) => res.setHeader(key, value));
            res.end(Buffer.from(await response.arrayBuffer()));
          } catch (error) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: (error as Error).message }));
          }
        });
      serve("/api/preview", async () => {
        const mod = await server.ssrLoadModule("/worker/preview.ts");
        return (mod as typeof import("./worker/preview")).handlePreview;
      });
      serve("/api/frame", async () => {
        const mod = await server.ssrLoadModule("/worker/frame.ts");
        return (mod as typeof import("./worker/frame")).handleFrame;
      });
    },
  };
}

/**
 * Transformers.js (the voice model worker, src/lib/voice-model-worker.ts)
 * bundles ONNX Runtime, which names its WASM with `new URL(…, import.meta.url)`,
 * so Vite copies the 26 MB file into dist. That is over Cloudflare's 25 MiB
 * per-asset limit, and never used: Transformers.js loads the runtime from
 * jsDelivr instead (and keeps it in the voice model's cache). Drop it.
 */
function dropOnnxWasm(): Plugin {
  return {
    name: "bento-drop-onnx-wasm",
    apply: "build",
    generateBundle(_options, bundle) {
      for (const name of Object.keys(bundle)) {
        if (/(^|\/)ort-wasm[^/]*\.wasm$/.test(name)) delete bundle[name];
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ""), ...process.env };
  const rawUrl =
    env.SITE_URL ||
    (env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${env.VERCEL_PROJECT_PRODUCTION_URL}` : "");
  const siteUrl = rawUrl ? rawUrl.replace(/\/+$/, "") + "/" : undefined;
  // Preview / dev deployments on Vercel get noindex; SEO_NOINDEX=1 forces it.
  const indexable =
    env.SEO_NOINDEX !== "1" && (!env.VERCEL_ENV || env.VERCEL_ENV === "production");

  return {
    plugins: [
      react(),
      tailwindcss(),
      bentoSeo(siteUrl, indexable),
      nonBlockingEntryCss(),
      bentoPreviewApi(),
      dropOnnxWasm(),
    ],
    worker: { plugins: () => [dropOnnxWasm()] },
    build: {
      rolldownOptions: {
        output: {
          // Without groups every icon and small shared module became its own
          // chunk (over 100 requests at startup). `$initial` keeps each group
          // to modules the entry imports statically, so lazy editors stay out.
          codeSplitting: {
            groups: [
              { name: "vendor", test: /node_modules[\\/]/, tags: ["$initial"] },
              // Named `index` so the entry stylesheet stays `index-*.css` (nonBlockingEntryCss).
              { name: "index", test: /[\\/]src[\\/]/, tags: ["$initial"] },
            ],
          },
        },
      },
    },
    resolve: {
      alias: { "@": path.resolve(import.meta.dirname, "src") },
    },
    optimizeDeps: {
      // The schema builder is lazy-loaded, so without this Vite finds these
      // deps mid-session, re-optimizes, and the JSON view's shiki chunks 504.
      include: [
        "@pierre/diffs",
        "@pierre/diffs/react",
        "@dnd-kit/core",
        "@dnd-kit/sortable",
        "@dnd-kit/utilities",
        "next-themes",
        // Lazy-loaded editors (Monaco for .txt / .mermaid, Mermaid renderer).
        "monaco-editor",
        "@monaco-editor/react",
        "mermaid",
        // Developer file types (lazy panes).
        "yaml",
        "smol-toml",
        "sql.js",
        "@eslint-community/regexpp",
        "regexp-tree",
        // TypeScript playground (.tsp): console formatting, source maps.
        "object-inspect",
        "@jridgewell/trace-mapping",
        // Audio editor (.audio): recorder, encoders.
        "wavesurfer.js",
        "wavesurfer.js/dist/plugins/record.esm.js",
        "mediabunny",
        "@mediabunny/mp3-encoder",
        "@mediabunny/flac-encoder",
        // Preset pictures of the prompt board (.prompter).
        "three",
        // Chunk PDF: imported by its worker only.
        "pdf-lib",
        "fflate",
      ],
    },
  };
});
