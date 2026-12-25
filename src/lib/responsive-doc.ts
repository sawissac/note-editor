/**
 * `.responsive` files: websites, each shown on a board of device screens.
 *
 * A site is one web address with its own board; a screen is one device on
 * that board, showing the site at the device's size. `shown` lists the sites
 * on view, side by side in that order, and `shares` how wide each one is.
 *
 * Addresses are always http(s): {@link readUrl} is the only way in, for typed
 * text and for a file's own contents alike, so a file from someone else can
 * never put a `javascript:` or `data:` address into a frame.
 */
import {
  type CustomDevice,
  chromeOf,
  type Device,
  deviceSize,
  findDevice,
} from "@/lib/responsive-devices";

export type Screen = {
  id: string;
  /** Id in the device list, or of one of the file's own sizes. */
  device: string;
  /** Top-left corner of the device's body, in board units. */
  x: number;
  y: number;
  /** Page size in CSS px; differs from the device's once resized. */
  width: number;
  height: number;
  /** Turned a quarter from how the device is normally held. */
  rotated: boolean;
};

export type Site = { id: string; url: string; screens: Screen[] };

export type ResponsiveDoc = {
  version: 1;
  sites: Site[];
  /** Ids of the sites on view, left to right. */
  shown: string[];
  /** Width of each shown site; they add up to 1. */
  shares: number[];
  /** Sizes the user made. */
  custom: CustomDevice[];
  /** Ids of starred devices. */
  favorites: string[];
};

/** Most sites side by side. */
export const MAX_SHOWN = 4;
/** Page size limits, CSS px. */
export const MIN_SIDE = 120;
export const MAX_SIDE = 4096;

export const newResponsiveId = () =>
  crypto.randomUUID().replace(/-/g, "").slice(0, 10);

export const emptyResponsive = (): ResponsiveDoc => ({
  version: 1,
  sites: [],
  shown: [],
  shares: [],
  custom: [],
  favorites: [],
});

export const evenShares = (count: number): number[] =>
  Array.from({ length: count }, () => 1 / count);

export const clampSide = (value: number) =>
  Math.round(Math.min(MAX_SIDE, Math.max(MIN_SIDE, value)));

/* ── Addresses ──────────────────────────────────────────────────────── */

/** `localhost`, `*.local`, or an IP address: usually served over http. */
const LOCAL =
  /^(localhost|[\w-]+\.local(host)?|\d{1,3}(\.\d{1,3}){3}|\[[\da-f:]+\])(:\d+)?([/?#].*)?$/i;
const DOMAIN = /^[\p{L}\d-]+(\.[\p{L}\d-]+)+(:\d+)?([/?#].*)?$/u;

/**
 * A typed address as a full URL, or null when it is not one. Without a
 * scheme, `localhost:3000` and IP addresses get http, everything else https.
 */
export function readUrl(input: string): string | null {
  const text = input.trim().replace(/^[<"']+|[>"']+$/g, "");
  if (!text) return null;
  const full = /^https?:\/\//i.test(text)
    ? text
    : LOCAL.test(text)
      ? `http://${text}`
      : DOMAIN.test(text)
        ? `https://${text}`
        : "";
  if (!full) return null;
  try {
    const url = new URL(full);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.href
      : null;
  } catch {
    return null;
  }
}

/** Addresses in pasted or typed text, split at spaces, commas and lines. */
export function readUrls(input: string): { urls: string[]; bad: string[] } {
  const urls: string[] = [];
  const bad: string[] = [];
  for (const part of input.split(/[\s,;]+/).filter(Boolean)) {
    const url = readUrl(part);
    if (!url) bad.push(part);
    else if (!urls.includes(url)) urls.push(url);
  }
  return { urls, bad };
}

/** Whether `url` points at this machine or the local network. */
export function isLocalUrl(url: string) {
  const { hostname } = new URL(url);
  return (
    hostname === "localhost" ||
    hostname === "[::1]" ||
    /\.(local|localhost)$/.test(hostname) ||
    /^(127|10)\./.test(hostname) ||
    /^192\.168\./.test(hostname) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(hostname)
  );
}

/** Short name of an address: `https://www.app.com/a/` → `app.com/a`. */
export function siteLabel(url: string) {
  const { host, pathname } = new URL(url);
  return `${host.replace(/^www\./, "")}${pathname.replace(/\/+$/, "")}`;
}

/* ── Laying screens out ─────────────────────────────────────────────── */

/** A screen's whole body on the board. */
export type Box = {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

/** Clear space between two screens, wide enough for their labels. */
export const SCREEN_GAP = 96;

export function screenBox(
  screen: Screen,
  custom: readonly CustomDevice[],
): Box {
  const chrome = chromeOf(findDevice(screen.device, custom), screen.rotated);
  return {
    id: screen.id,
    x: screen.x,
    y: screen.y,
    width: screen.width + chrome.left + chrome.right,
    height: screen.height + chrome.top + chrome.bottom,
  };
}

/** Where the next screen goes: right of them all, level with the top one. */
export function nextSpot(boxes: readonly Box[]) {
  if (!boxes.length) return { x: 0, y: 0 };
  return {
    x: Math.round(Math.max(...boxes.map((b) => b.x + b.width)) + SCREEN_GAP),
    y: Math.round(Math.min(...boxes.map((b) => b.y))),
  };
}

/** The rectangle around `boxes`. */
export function boundsOf(boxes: readonly Box[]) {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
  };
}

/**
 * Rows of screens, narrowest first, wrapped so the whole is about as wide
 * for its height as the board (`aspect`), hence as large as it can be when
 * it is fitted in view.
 */
export function tidyBoxes(boxes: readonly Box[], aspect: number) {
  const sorted = [...boxes].sort(
    (a, b) => a.width - b.width || a.height - b.height,
  );
  const area = sorted.reduce(
    (sum, b) => sum + (b.width + SCREEN_GAP) * (b.height + SCREEN_GAP),
    0,
  );
  const limit = Math.max(
    Math.sqrt(area * aspect),
    ...sorted.map((b) => b.width),
  );
  const spots = new Map<string, { x: number; y: number }>();
  let x = 0;
  let y = 0;
  let rowHeight = 0;
  for (const box of sorted) {
    if (x > 0 && x + box.width > limit) {
      x = 0;
      y += rowHeight + SCREEN_GAP;
      rowHeight = 0;
    }
    spots.set(box.id, { x: Math.round(x), y: Math.round(y) });
    x += box.width + SCREEN_GAP;
    rowHeight = Math.max(rowHeight, box.height);
  }
  return spots;
}

export function newScreen(
  device: Device,
  at: { x: number; y: number },
): Screen {
  return {
    id: newResponsiveId(),
    device: device.id,
    ...at,
    ...deviceSize(device, false),
    rotated: false,
  };
}

/** A site with one screen per device, in a row. */
export function newSite(
  url: string,
  deviceIds: readonly string[],
  custom: readonly CustomDevice[],
): Site {
  const screens: Screen[] = [];
  for (const id of deviceIds) {
    const at = nextSpot(screens.map((s) => screenBox(s, custom)));
    screens.push(newScreen(findDevice(id, custom), at));
  }
  return { id: newResponsiveId(), url, screens };
}

/* ── Which sites are on view ────────────────────────────────────────── */

export type View = Pick<ResponsiveDoc, "shown" | "shares">;

/** Puts `id` on view in place of `instead` (or alone). */
export function showInstead(view: View, id: string, instead: string): View {
  if (view.shown.includes(id)) return view;
  if (!view.shown.includes(instead)) return { shown: [id], shares: [1] };
  return {
    ...view,
    shown: view.shown.map((other) => (other === instead ? id : other)),
  };
}

/** Puts `id` on view to the right of `after`, all sharing the width. */
export function showBeside(view: View, id: string, after: string): View {
  if (view.shown.includes(id) || view.shown.length >= MAX_SHOWN) return view;
  const at = view.shown.indexOf(after);
  const shown = [...view.shown];
  shown.splice(at < 0 ? shown.length : at + 1, 0, id);
  return { shown, shares: evenShares(shown.length) };
}

/** Takes `id` off view; the rest grow into its place in proportion. */
export function hideSite(view: View, id: string): View {
  const at = view.shown.indexOf(id);
  if (at < 0) return view;
  const shown = view.shown.filter((other) => other !== id);
  const rest = view.shares.filter((_, i) => i !== at);
  const total = rest.reduce((sum, share) => sum + share, 0);
  return { shown, shares: rest.map((share) => share / total) };
}

/* ── Reading and writing ────────────────────────────────────────────── */

const isObj = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const num = (value: unknown, fallback: number) =>
  typeof value === "number" && Number.isFinite(value) ? value : fallback;
const str = (value: unknown) => (typeof value === "string" ? value : "");
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

/** Hands out each id once: a missing or repeated one gets a new one. */
function idReader() {
  const seen = new Set<string>();
  return (value: unknown) => {
    let id = str(value);
    if (!id || seen.has(id)) id = newResponsiveId();
    seen.add(id);
    return id;
  };
}

/** Throws when `text` is not a responsive board; an empty file is a new one. */
export function parseResponsive(text: string): ResponsiveDoc {
  if (!text.trim()) return emptyResponsive();
  const raw: unknown = JSON.parse(text);
  if (!isObj(raw) || !Array.isArray(raw.sites)) {
    throw new Error("no sites list");
  }

  const customId = idReader();
  const custom = list(raw.custom)
    .filter(isObj)
    .map((entry): CustomDevice => ({
      id: customId(entry.id),
      name: str(entry.name) || "Custom",
      width: clampSide(num(entry.width, 390)),
      height: clampSide(num(entry.height, 844)),
    }));

  const siteId = idReader();
  const screenId = idReader();
  const sites = raw.sites.filter(isObj).flatMap((entry): Site[] => {
    const url = readUrl(str(entry.url));
    if (!url) return [];
    const screens = list(entry.screens)
      .filter(isObj)
      .map((item): Screen => {
        const device = findDevice(str(item.device), custom);
        const rotated = item.rotated === true;
        const size = deviceSize(device, rotated);
        return {
          id: screenId(item.id),
          device: device.id,
          x: num(item.x, 0),
          y: num(item.y, 0),
          width: clampSide(num(item.width, size.width)),
          height: clampSide(num(item.height, size.height)),
          rotated,
        };
      });
    return [{ id: siteId(entry.id), url, screens }];
  });

  const known = new Set(sites.map((site) => site.id));
  let shown = [...new Set(list(raw.shown).map(str))]
    .filter((id) => known.has(id))
    .slice(0, MAX_SHOWN);
  if (!shown.length && sites.length) shown = [sites[0].id];
  const shares = list(raw.shares).map((share) => num(share, 0));
  const total = shares.reduce((sum, share) => sum + share, 0);
  const usable =
    shares.length === shown.length && shares.every((share) => share > 0.05);

  return {
    version: 1,
    sites,
    shown,
    shares: usable
      ? shares.map((share) => share / total)
      : evenShares(shown.length),
    custom,
    favorites: [...new Set(list(raw.favorites).map(str).filter(Boolean))],
  };
}

export function serializeResponsive(doc: ResponsiveDoc) {
  return `${JSON.stringify(doc, null, 1)}\n`;
}
