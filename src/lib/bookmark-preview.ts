/**
 * Website previews for `.bookmark` files — title, description, picture and
 * icon of a page. A browser page cannot read other sites' HTML (CORS), so the
 * app's own Worker reads the page and answers with its Open Graph / meta data
 * (`GET /api/preview`, see worker/preview.ts; `pnpm dev` serves the same
 * handler). Only the bookmarked URL is sent, and only when a preview is asked
 * for (adding a link, or "Fetch previews").
 */
import { type BookmarkPreview, httpUrl } from "@/lib/bookmark-doc";

const ENDPOINT = "/api/preview";

type PreviewAnswer = {
  error?: unknown;
  title?: unknown;
  description?: unknown;
  image?: unknown;
  logo?: unknown;
  siteName?: unknown;
};

const text = (value: unknown) =>
  typeof value === "string" ? value.trim() : "";

/** Fetches the preview of `url`. Throws with a user-facing message. */
export async function fetchBookmarkPreview(
  url: string,
  signal?: AbortSignal,
): Promise<BookmarkPreview> {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    throw new Error("You are offline — previews need a connection.");
  }
  let response: Response;
  try {
    response = await fetch(`${ENDPOINT}?url=${encodeURIComponent(url)}`, {
      signal,
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new Error("The preview service could not be reached.");
  }
  const body = (await response
    .json()
    .catch(() => null)) as PreviewAnswer | null;
  if (!response.ok || !body || body.error) {
    throw new Error(
      text(body?.error) || `The preview service answered ${response.status}.`,
    );
  }
  return {
    title: text(body.title),
    description: text(body.description),
    image: httpUrl(body.image),
    logo: httpUrl(body.logo),
    siteName: text(body.siteName),
    fetchedAt: new Date().toISOString(),
  };
}
