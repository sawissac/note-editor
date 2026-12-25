/**
 * `GET /api/frame?url=…&from=…` — may this page be shown inside another one?
 *
 * Asked by `.responsive` boards before they show a site. A browser never
 * tells a page that a frame was refused, so the board would only show the
 * browser's own error page; the answer is in the site's response headers,
 * which only a server can read. `from` is the origin of the board.
 *
 * Same fetching and safeguards as the previews (worker/preview.ts).
 */
import { answerAboutPage, json } from "./preview";

export type FrameAnswer = { embed: boolean };

/** Short: a developer changing these headers wants to see it work. */
const FRAME_MAX_AGE = 300;

/** Whether one `frame-ancestors` source lets `from` in. */
function sourceAllows(source: string, page: URL, from: URL) {
  const rule = source.toLowerCase();
  if (rule === "*") return true;
  if (rule === "'none'") return false;
  if (rule === "'self'") return page.origin === from.origin;
  if (/^[a-z][a-z\d+.-]*:$/.test(rule)) return from.protocol === rule;
  const parts = /^(?:([a-z][a-z\d+.-]*):\/\/)?([^/:]+)(?::(\d+|\*))?/.exec(
    rule,
  );
  if (!parts) return false;
  const [, scheme, host, port] = parts;
  // `http://…` also covers https; without a scheme the page's own counts.
  const wanted = `${scheme ?? page.protocol.slice(0, -1)}:`;
  if (from.protocol !== wanted && from.protocol !== "https:") return false;
  if (port && port !== "*") {
    const standard = from.protocol === "https:" ? "443" : "80";
    if ((from.port || standard) !== port) return false;
  } else if (!port && from.port) {
    return false;
  }
  return host.startsWith("*.")
    ? from.hostname.endsWith(host.slice(1))
    : from.hostname === host;
}

/** The browser's rules: `frame-ancestors` when there is one, else the header. */
export function mayFrame(headers: Headers, page: URL, from: URL) {
  // Several policies arrive joined by commas; every one of them must agree.
  const ancestors = (headers.get("content-security-policy") ?? "")
    .split(",")
    .flatMap((policy) => policy.split(";"))
    .map((directive) => directive.trim().split(/\s+/))
    .filter(([name]) => name?.toLowerCase() === "frame-ancestors");
  if (ancestors.length) {
    return ancestors.every(([, ...sources]) =>
      sources.some((source) => sourceAllows(source, page, from)),
    );
  }
  const options = (headers.get("x-frame-options") ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase());
  if (options.includes("deny")) return false;
  if (options.includes("sameorigin")) return page.origin === from.origin;
  return true;
}

export function handleFrame(request: Request): Promise<Response> {
  return answerAboutPage(request, async ({ response, url }) => {
    await response.body?.cancel();
    const own = new URL(request.url);
    const asked = own.searchParams.get("from");
    const from = asked && URL.canParse(asked) ? new URL(asked) : own;
    const answer: FrameAnswer = {
      embed: mayFrame(response.headers, url, from),
    };
    return json(answer, 200, FRAME_MAX_AGE);
  });
}
