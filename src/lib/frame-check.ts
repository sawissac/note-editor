/**
 * Whether the browser will show a site inside a `.responsive` frame.
 *
 * Many sites (Slack, Google, banks) forbid it in their response headers, and
 * the browser then draws its own error page without telling the app. So the
 * app's Worker reads the headers first (`GET /api/frame`, worker/frame.ts;
 * `pnpm dev` serves the same handler). Only the site's address is sent, and
 * never one on this machine or the local network.
 */
import { isLocalUrl } from "@/lib/responsive-doc";

/**
 * - `ok` — it can be shown, or there is no way to tell: try it.
 * - `blocked` — the site forbids being shown inside another page.
 * - `insecure` — an http page inside this https one; browsers refuse those.
 */
export type FrameVerdict = "ok" | "blocked" | "insecure";

const known = new Map<string, Promise<FrameVerdict>>();

async function ask(url: string): Promise<FrameVerdict> {
  const query = new URLSearchParams({ url, from: window.location.origin });
  try {
    const response = await fetch(`/api/frame?${query}`);
    if (!response.ok) return "ok";
    const answer = (await response.json()) as { embed?: unknown };
    return answer.embed === false ? "blocked" : "ok";
  } catch {
    return "ok";
  }
}

/** The verdict on `url`; asked once per address while the app is open. */
export function checkFrame(url: string): Promise<FrameVerdict> {
  if (new URL(url).origin === window.location.origin || isLocalUrl(url)) {
    return Promise.resolve("ok");
  }
  if (window.location.protocol === "https:" && url.startsWith("http:")) {
    return Promise.resolve("insecure");
  }
  let verdict = known.get(url);
  if (!verdict) {
    verdict = ask(url);
    known.set(url, verdict);
  }
  return verdict;
}

/** Forgets the verdict on `url`, so a reload asks again. */
export const forgetFrame = (url: string) => void known.delete(url);
