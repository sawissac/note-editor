/**
 * `.moodboard` files: a mood board — pictures, colour swatches, words,
 * quotes, notes and links laid out as a masonry wall (see `MoodboardPane`).
 * Stored as JSON: the tiles in reading order plus a few layout settings.
 * Pictures are embedded as `data:image/…` URLs, so a board stays one
 * self-contained file.
 */
import { toHex6 } from "@/lib/color-doc";
import { hostOf, httpUrl, normalizeUrl } from "@/lib/bookmark-doc";

/** A picture; `width` / `height` are its pixel size, for the aspect ratio. */
export type MoodImage = {
  id: string;
  type: "image";
  /** Column of the wall it sits in (0-based); order within it follows `items`. */
  col: number;
  src: string;
  width: number;
  height: number;
  caption: string;
  /** Optional original workspace image, retained when sent from the image editor. */
  sourceFileId?: string;
  sourcePath?: string;
};

/** A colour swatch, with an optional name ("Sage", "Brand red"). */
export type MoodColor = {
  id: string;
  type: "color";
  /** Column of the wall it sits in (0-based); order within it follows `items`. */
  col: number;
  /** `#rrggbb`. */
  hex: string;
  name: string;
};

/**
 * How a text tile is set: a big display `word`, a serif `quote` (a last
 * line starting with "—" credits the author) or a plain `note`.
 */
export type MoodTextStyle = "word" | "quote" | "note";

export type MoodText = {
  id: string;
  type: "text";
  /** Column of the wall it sits in (0-based); order within it follows `items`. */
  col: number;
  text: string;
  style: MoodTextStyle;
};

/** A web link; title, site and picture come from the page's preview. */
export type MoodLink = {
  id: string;
  type: "link";
  /** Column of the wall it sits in (0-based); order within it follows `items`. */
  col: number;
  url: string;
  title: string;
  site: string;
  /** The page's preview picture (an http(s) URL), `""` when it has none. */
  image: string;
};

export type MoodItem = MoodImage | MoodColor | MoodText | MoodLink;
export type MoodItemType = MoodItem["type"];

/** A place on the wall: column, and position among that column's tiles. */
export type MoodSlot = { col: number; index: number };

/** Space between tiles. */
export type MoodSpacing = "tight" | "normal" | "airy";

export type MoodboardDoc = {
  version: 1;
  title: string;
  /** Columns wanted; narrow panes show fewer (see {@link columnCount}). */
  columns: number;
  spacing: MoodSpacing;
  /** Round the tiles' corners. */
  rounded: boolean;
  /** Show picture captions under the pictures. */
  captions: boolean;
  items: MoodItem[];
};

export const MIN_COLUMNS = 2;
export const MAX_COLUMNS = 6;

/** Gap between tiles, in px, per spacing. */
export const SPACING_PX: Record<MoodSpacing, number> = {
  tight: 6,
  normal: 12,
  airy: 20,
};

export const SPACINGS: readonly MoodSpacing[] = ["tight", "normal", "airy"];
export const TEXT_STYLES: readonly MoodTextStyle[] = ["word", "quote", "note"];

/** Narrowest a column may get before the wall drops a column. */
export const MIN_TILE_PX = 140;

export function newMoodId() {
  return Math.random().toString(36).slice(2, 10).padEnd(8, "0");
}

export function emptyMoodboard(): MoodboardDoc {
  return {
    version: 1,
    title: "",
    columns: 4,
    spacing: "normal",
    rounded: true,
    captions: true,
    items: [],
  };
}

/**
 * What a new `.moodboard` starts with: a word, a quote, a warm palette and a
 * note on how to add pictures — so the file shows what it is for.
 */
export function starterMoodboard(): MoodboardDoc {
  const color = (hex: string, name: string): MoodColor => ({
    id: newMoodId(),
    type: "color",
    col: -1,
    hex,
    name,
  });
  const text = (value: string, style: MoodTextStyle): MoodText => ({
    id: newMoodId(),
    type: "text",
    col: -1,
    text: value,
    style,
  });
  const board = emptyMoodboard();
  return {
    ...board,
    title: "Moodboard",
    items: placeUnplaced(board.columns, [
      text("Quiet mornings", "word"),
      color("#e9e4da", "Linen"),
      color("#c8b6a6", "Oat"),
      text("Less, but better.\n— Dieter Rams", "quote"),
      color("#8d7b68", "Walnut"),
      color("#5c8374", "Sage"),
      text(
        "Drop, paste or pick pictures to start. Drag tiles to arrange them; " +
          "click one to edit it on the right.",
        "note",
      ),
      color("#183d3d", "Pine"),
    ]),
  };
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) && v > 0 ? v : fallback;

/** Fills defaults; `null` for anything that is not a known tile. */
function normalizeItem(raw: unknown): MoodItem | null {
  if (!isObj(raw)) return null;
  const id = str(raw.id) || newMoodId();
  // -1: not placed yet (an older file); `parseMoodboard` places it.
  const col =
    typeof raw.col === "number" && Number.isInteger(raw.col) && raw.col >= 0
      ? Math.min(raw.col, MAX_COLUMNS - 1)
      : -1;
  switch (raw.type) {
    case "image": {
      const src = str(raw.src);
      if (!src.startsWith("data:image/")) return null;
      return {
        id,
        type: "image",
        col,
        src,
        width: num(raw.width, 400),
        height: num(raw.height, 300),
        caption: str(raw.caption),
        ...(typeof raw.sourceFileId === "string"
          ? { sourceFileId: raw.sourceFileId }
          : {}),
        ...(typeof raw.sourcePath === "string"
          ? { sourcePath: raw.sourcePath }
          : {}),
      };
    }
    case "color": {
      const hex = toHex6(str(raw.hex));
      return hex ? { id, type: "color", col, hex, name: str(raw.name) } : null;
    }
    case "text":
      return {
        id,
        type: "text",
        col,
        text: str(raw.text),
        style: TEXT_STYLES.includes(raw.style as MoodTextStyle)
          ? (raw.style as MoodTextStyle)
          : "note",
      };
    case "link": {
      const url = httpUrl(raw.url);
      if (!url) return null;
      return {
        id,
        type: "link",
        col,
        url,
        title: str(raw.title),
        site: str(raw.site) || hostOf(url),
        image: httpUrl(raw.image),
      };
    }
  }
  return null;
}

/**
 * The board in `text`. Empty text is a blank board; anything that is not a
 * moodboard throws. Unknown tiles are dropped, repeated ids renewed.
 */
export function parseMoodboard(text: string): MoodboardDoc {
  if (!text.trim()) return emptyMoodboard();
  const raw: unknown = JSON.parse(text);
  if (!isObj(raw) || !Array.isArray(raw.items)) {
    throw new Error("no items list");
  }
  const base = emptyMoodboard();
  const columns =
    typeof raw.columns === "number" && Number.isFinite(raw.columns)
      ? Math.round(Math.min(MAX_COLUMNS, Math.max(MIN_COLUMNS, raw.columns)))
      : base.columns;
  const seen = new Set<string>();
  const items: MoodItem[] = [];
  for (const entry of raw.items) {
    const item = normalizeItem(entry);
    if (!item) continue;
    if (seen.has(item.id)) item.id = newMoodId();
    seen.add(item.id);
    items.push(item);
  }
  return {
    version: 1,
    title: str(raw.title),
    columns,
    spacing: SPACINGS.includes(raw.spacing as MoodSpacing)
      ? (raw.spacing as MoodSpacing)
      : base.spacing,
    rounded: raw.rounded !== false,
    captions: raw.captions !== false,
    items: placeUnplaced(columns, items),
  };
}

export function serializeMoodboard(doc: MoodboardDoc) {
  return `${JSON.stringify(doc, null, 1)}\n`;
}

/** A copy of `item` under a new id. */
export function cloneItem(item: MoodItem): MoodItem {
  return { ...item, id: newMoodId() };
}

const HEX_COLOR = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;
const FUNC_COLOR = /^(?:rgba?|hsla?)\(.+\)$/i;

/**
 * A tile for pasted or dropped text: a web address becomes a link, a colour
 * (`#hex`, `rgb()`, `hsl()`) a swatch, a few words a display word, text in
 * quotation marks a quote, anything else a note. Null for blank text.
 */
export function itemFromText(raw: string): MoodItem | null {
  const text = raw.trim();
  if (!text) return null;
  const id = newMoodId();
  if (!text.includes("\n")) {
    const url = normalizeUrl(text);
    if (url && /^https?:\/\//i.test(text)) {
      return {
        id,
        type: "link",
        col: 0,
        url,
        title: "",
        site: hostOf(url),
        image: "",
      };
    }
    if (HEX_COLOR.test(text) || FUNC_COLOR.test(text)) {
      const hex = toHex6(text);
      if (hex) return { id, type: "color", col: 0, hex, name: "" };
    }
  }
  const quoted = /^["“«„]/.test(text);
  const words = text.split(/\s+/).length;
  const style: MoodTextStyle = quoted
    ? "quote"
    : words <= 3 && text.length <= 28 && !text.includes("\n")
      ? "word"
      : "note";
  return { id, type: "text", col: 0, text, style };
}

/**
 * A quote's body and credit: a last line starting with "—", "–" or "-"
 * names who said it.
 */
export function splitQuote(text: string): { body: string; cite: string } {
  const lines = text.trimEnd().split("\n");
  const last = lines.at(-1)?.trim() ?? "";
  if (lines.length > 1 && /^[—–-]\s*\S/.test(last)) {
    return {
      body: lines.slice(0, -1).join("\n").trim(),
      cite: last.replace(/^[—–-]\s*/, ""),
    };
  }
  return { body: text.trim(), cite: "" };
}

/** The board's swatch colours, each once, in board order. */
export function boardColors(doc: Pick<MoodboardDoc, "items">) {
  const seen = new Set<string>();
  const hexes: string[] = [];
  for (const item of doc.items) {
    if (item.type === "color" && !seen.has(item.hex)) {
      seen.add(item.hex);
      hexes.push(item.hex);
    }
  }
  return hexes;
}

/** Columns that fit `width` px: at most `wanted`, each ≥ {@link MIN_TILE_PX}. */
export function columnCount(width: number, wanted: number, gap: number) {
  if (width <= 0) return wanted;
  const fit = Math.floor((width + gap) / (MIN_TILE_PX + gap));
  return Math.max(1, Math.min(wanted, fit));
}

/** Clamp, as CSS `clamp()` does. */
const clamp = (min: number, value: number, max: number) =>
  Math.min(max, Math.max(min, value));

/** Rough rendered height of wrapped text, for the first layout pass. */
function textHeight(
  text: string,
  width: number,
  fontSize: number,
  lineHeight: number,
  charWidth: number,
) {
  const perLine = Math.max(1, Math.floor(width / (fontSize * charWidth)));
  const lines = text
    .split("\n")
    .reduce(
      (sum, line) => sum + Math.max(1, Math.ceil(line.length / perLine)),
      0,
    );
  return lines * fontSize * lineHeight;
}

/**
 * A tile's height at `width` px before it has been measured — close enough
 * that the first layout rarely moves once real heights arrive. Keep in step
 * with the tile styles in `moodboard-pane.css`.
 */
export function estimateHeight(
  item: MoodItem,
  width: number,
  captions: boolean,
) {
  switch (item.type) {
    case "image":
      return (
        (width * item.height) / item.width +
        (captions && item.caption.trim() ? 28 : 0)
      );
    case "color":
      return width;
    case "link":
      return (item.image ? width / 1.91 : 0) + 76;
    case "text": {
      const inner = Math.max(40, width - 32);
      if (item.style === "word") {
        const size = clamp(20, width * 0.12, 44);
        return textHeight(item.text || " ", inner, size, 1.08, 0.56) + 32;
      }
      if (item.style === "quote") {
        const { body, cite } = splitQuote(item.text);
        const size = clamp(15, width * 0.07, 22);
        return (
          textHeight(body || " ", inner, size, 1.4, 0.48) + (cite ? 26 : 0) + 62
        );
      }
      return textHeight(item.text || " ", inner, 13, 1.55, 0.55) + 32;
    }
  }
}

/** The column a tile shows in when the wall has `cols` columns. */
export function shownColumn(item: Pick<MoodItem, "col">, cols: number) {
  return Math.max(0, item.col) % Math.max(1, cols);
}

/** The tiles of each of `cols` columns, top to bottom. */
export function groupColumns(items: readonly MoodItem[], cols: number) {
  const columns: MoodItem[][] = Array.from(
    { length: Math.max(1, cols) },
    () => [],
  );
  for (const item of items) columns[shownColumn(item, cols)].push(item);
  return columns;
}

/**
 * `moving` placed at `slot` of a `cols`-column wall: taken out of wherever
 * they were, given the slot's column, and put before the tile now at
 * `slot.index` of that column (or after its last tile).
 */
export function placeItems(
  items: readonly MoodItem[],
  moving: readonly MoodItem[],
  slot: MoodSlot,
  cols: number,
): MoodItem[] {
  const ids = new Set(moving.map((m) => m.id));
  const rest = items.filter((x) => !ids.has(x.id));
  const placed = moving.map((m) => ({ ...m, col: slot.col }) as MoodItem);
  const inCol = rest.filter((x) => shownColumn(x, cols) === slot.col);
  const index = Math.max(0, slot.index);
  const at =
    index < inCol.length
      ? rest.indexOf(inCol[index])
      : inCol.length
        ? rest.indexOf(inCol[inCol.length - 1]) + 1
        : rest.length;
  return [...rest.slice(0, at), ...placed, ...rest.slice(at)];
}

/**
 * The column each of `items` goes to when each takes the shortest column
 * so far (ties to the leftmost), starting from column heights `start`.
 */
export function masonry<T>(
  items: readonly T[],
  cols: number,
  heightOf: (item: T) => number,
  gap: number,
  start: readonly number[] = [],
): number[] {
  const heights = Array.from(
    { length: Math.max(1, cols) },
    (_, c) => start[c] ?? 0,
  );
  return items.map((item) => {
    let best = 0;
    for (let c = 1; c < heights.length; c++) {
      if (heights[c] < heights[best] - 1) best = c;
    }
    heights[best] += heightOf(item) + gap;
    return best;
  });
}

/** Column width assumed when tiles are placed without a view. */
const TYPICAL_WIDTH = 240;

/** Gives every unplaced tile (`col` -1) the shortest column at the time. */
export function placeUnplaced(cols: number, items: MoodItem[]): MoodItem[] {
  if (items.every((x) => x.col >= 0)) return items;
  const heights = Array.from({ length: cols }, () => 0);
  return items.map((item) => {
    let placed = item;
    if (item.col < 0) {
      placed = {
        ...item,
        col: heights.indexOf(Math.min(...heights)),
      } as MoodItem;
    }
    heights[placed.col % cols] +=
      estimateHeight(placed, TYPICAL_WIDTH, true) + 12;
    return placed;
  });
}

/**
 * Every tile re-assigned so the columns come out about even, keeping the
 * reading order (along the tops of the columns, then down).
 */
export function balanceColumns(
  items: readonly MoodItem[],
  cols: number,
  heightOf: (item: MoodItem) => number,
  gap: number,
): MoodItem[] {
  const grouped = groupColumns(items, cols);
  const order: MoodItem[] = [];
  const deepest = Math.max(0, ...grouped.map((c) => c.length));
  for (let row = 0; row < deepest; row++) {
    for (const column of grouped) if (column[row]) order.push(column[row]);
  }
  const assigned = masonry(order, cols, heightOf, gap);
  return order.map((item, i) => ({ ...item, col: assigned[i] }) as MoodItem);
}
