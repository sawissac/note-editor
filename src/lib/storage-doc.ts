/**
 * A `.storage` file connects this workspace to the user's own Supabase
 * project. It holds the project's address and its publishable key, which is
 * made to be seen: without a username and password it opens nothing. The
 * sign-in stays out of the file (see `cloud-api.ts`).
 */
export type StorageDoc = {
  /** `https://<ref>.supabase.co`; empty until connected. */
  url: string;
  /** The project's publishable key. */
  key: string;
  /** Also upload `.env` and API key files. */
  includeSecrets: boolean;
};

export const EMPTY_STORAGE: StorageDoc = {
  url: "",
  key: "",
  includeSecrets: false,
};

export function serializeStorage(doc: StorageDoc) {
  return `${JSON.stringify(doc, null, 2)}\n`;
}

/** Starter content for a new `.storage` file: not connected yet. */
export const BLANK_STORAGE = serializeStorage(EMPTY_STORAGE);

/** Reads a stored `.storage`; anything unreadable starts from the defaults. */
export function parseStorage(text: string): StorageDoc {
  try {
    const raw = JSON.parse(text) as Record<string, unknown> | null;
    return {
      url: typeof raw?.url === "string" ? raw.url : "",
      key: typeof raw?.key === "string" ? raw.key : "",
      includeSecrets: raw?.includeSecrets === true,
    };
  } catch {
    return { ...EMPTY_STORAGE };
  }
}

/** `<ref>` of a `https://<ref>.supabase.co` address, for dashboard links. */
export function projectRef(url: string) {
  return /^https:\/\/([a-z0-9]+)\.supabase\.co$/.exec(url)?.[1] ?? null;
}

/** The project address in whatever was pasted, or null when there is none. */
export function readProjectUrl(typed: string): string | null {
  const text = typed.trim();
  if (/^[a-z0-9]{20}$/.test(text)) return `https://${text}.supabase.co`;
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  // The dashboard's own address names the project too.
  const ref = /^\/dashboard\/project\/([a-z0-9]{20})(\/|$)/.exec(url.pathname);
  if (url.hostname === "supabase.com") {
    return ref ? `https://${ref[1]}.supabase.co` : null;
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  return url.protocol === "https:" || (local && url.protocol === "http:")
    ? url.origin
    : null;
}

/**
 * What kind of key was pasted. A secret key skips every access rule, so it
 * must never be used or saved here. Older projects have long `eyJ…` keys
 * that name their role inside.
 */
export function keyKind(typed: string): "publishable" | "secret" | "unknown" {
  const key = typed.trim();
  if (key.startsWith("sb_publishable_")) return "publishable";
  if (key.startsWith("sb_secret_")) return "secret";
  try {
    const body = key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { role } = JSON.parse(atob(body)) as { role?: string };
    return role === "anon" ? "publishable" : "secret";
  } catch {
    return "unknown";
  }
}

/**
 * Finds the project's address and publishable key in pasted `.env` text. The
 * variable names differ per framework (`VITE_…`, `NEXT_PUBLIC_…`), so the
 * values decide. A secret key is only reported, never returned.
 */
export function readEnv(pasted: string): {
  url: string | null;
  key: string | null;
  hasSecret: boolean;
} {
  const text = pasted.replace(/^\s*#.*$/gm, "");
  const named = [
    ...text.matchAll(/^.*SUPABASE_URL\s*=\s*["']?([^"'\s#]+)/gm),
  ].map((match) => match[1]);
  const plain = text.match(/https:\/\/[a-z0-9]+\.supabase\.co\b/g) ?? [];
  const keys =
    text.match(/sb_(?:publishable|secret)_[\w-]+|eyJ[\w-]+\.[\w-]+\.[\w-]+/g) ??
    [];
  const usable = keys.filter((key) => keyKind(key) === "publishable");
  return {
    url: [...named, ...plain].map(readProjectUrl).find(Boolean) ?? null,
    key: usable.find((key) => key.startsWith("sb_")) ?? usable[0] ?? null,
    hasSecret: keys.some((key) => keyKind(key) === "secret"),
  };
}
