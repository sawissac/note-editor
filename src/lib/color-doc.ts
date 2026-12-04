/**
 * `.color` files: a colour palette, usually scanned from an image. Stored as
 * JSON — the colours, how many were asked for, and a small copy of the
 * source image so the palette can be re-scanned at a different size later.
 *
 * Extraction runs on `colorthief` (MMCQ quantization in OKLCH), loaded on
 * demand. A `.theme` file reads the same `colors` list (see `theme-doc.ts`).
 */
import { colord, extend } from "colord";
import namesPlugin from "colord/plugins/names";

import { sniffImageFormat } from "@/lib/image-formats";

// Lets typed / hand-written colours use CSS names ("teal", "rebeccapurple").
extend([namesPlugin]);

export type PaletteColor = {
  /** Stable id, so a colour keeps its identity while its hex is edited. */
  id: string;
  /** `#rrggbb`. */
  hex: string;
  /** Share of the scanned image this colour covers, 0–1 (0 if added by hand). */
  share: number;
};

export type ColorDoc = {
  version: 1;
  /** How many colours to scan for. */
  count: number;
  /** Quantize in perceptual OKLCH (default) or plain RGB. */
  colorSpace: "oklch" | "rgb";
  /** Leave out near-white pixels while scanning. */
  ignoreWhite: boolean;
  colors: PaletteColor[];
  /** Down-scaled source image (data: URL), or null when none was scanned. */
  image: string | null;
};

export const MIN_COUNT = 2;
export const MAX_COUNT = 20;
/** Longest side of the stored source image. Plenty for quantization. */
const THUMB_SIDE = 480;

export const newColorId = () =>
  Math.random().toString(36).slice(2, 10).padEnd(8, "0");

/** A starter palette (the app's own sage), so a new file is not blank. */
export function defaultColorDoc(): ColorDoc {
  return {
    version: 1,
    count: 5,
    colorSpace: "oklch",
    ignoreWhite: true,
    colors: ["#040d12", "#183d3d", "#5c8374", "#93b1a6", "#eef3f1"].map(
      (hex) => ({ id: newColorId(), hex, share: 0 }),
    ),
    image: null,
  };
}

export function serializeColor(doc: ColorDoc) {
  return `${JSON.stringify(doc, null, 2)}\n`;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** `#rrggbb` for any CSS colour colord understands, else null. */
export function toHex6(value: string): string | null {
  const c = colord(value.trim());
  return c.isValid() ? c.alpha(1).toHex().slice(0, 7) : null;
}

/**
 * Reads a `.color` file. A bare array of colour strings is accepted too,
 * so a hand-written `["#fff", "#000"]` opens. Empty → the starter palette.
 */
export function parseColor(text: string): ColorDoc {
  if (!text.trim()) return defaultColorDoc();
  const raw: unknown = JSON.parse(text);
  const base = defaultColorDoc();
  const list = Array.isArray(raw) ? raw : isObj(raw) ? raw.colors : null;
  if (!Array.isArray(list)) throw new Error("Expected a list of colours");
  const colors: PaletteColor[] = [];
  for (const item of list) {
    const hex =
      typeof item === "string"
        ? toHex6(item)
        : isObj(item) && typeof item.hex === "string"
          ? toHex6(item.hex)
          : null;
    if (!hex) continue;
    const share =
      isObj(item) && typeof item.share === "number" && item.share >= 0
        ? Math.min(1, item.share)
        : 0;
    const id =
      isObj(item) && typeof item.id === "string" && item.id
        ? item.id
        : newColorId();
    colors.push({ id, hex, share });
  }
  const obj = isObj(raw) ? raw : {};
  const count =
    typeof obj.count === "number" && Number.isFinite(obj.count)
      ? Math.round(Math.min(MAX_COUNT, Math.max(MIN_COUNT, obj.count)))
      : Math.min(MAX_COUNT, Math.max(MIN_COUNT, colors.length || base.count));
  return {
    version: 1,
    count,
    colorSpace: obj.colorSpace === "rgb" ? "rgb" : "oklch",
    ignoreWhite: obj.ignoreWhite !== false,
    colors,
    image:
      typeof obj.image === "string" && obj.image.startsWith("data:image/")
        ? obj.image
        : null,
  };
}

/** The hex list of a palette — what a `.theme` consumes. */
export function paletteHexes(doc: Pick<ColorDoc, "colors">) {
  return doc.colors.map((c) => c.hex);
}

/**
 * Turns image bytes of any format the image pane reads (PNG, JPEG, WebP,
 * HEIC, TIFF, SVG, …) into the small data: URL a `.color` file stores.
 */
export async function imageToThumbnail(bytes: ArrayBuffer): Promise<string> {
  const format = sniffImageFormat(bytes);
  if (!format) throw new Error("The image format is not recognised.");
  const { decodeImage, fitWithin } = await import("@/lib/image-tools");
  const { canvas } = await decodeImage(bytes, format);
  const small = await fitWithin(canvas, THUMB_SIDE);
  const webp = small.toDataURL("image/webp", 0.85);
  return webp.startsWith("data:image/webp")
    ? webp
    : small.toDataURL("image/jpeg", 0.85);
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read the image."));
    img.src = src;
  });
}

/**
 * Scans `image` (a data: URL) for `count` dominant colours, biggest share
 * first. colorthief may return fewer when the image has fewer distinct
 * colours. Colours that match one in `keep` (by hex) keep its id.
 */
export async function extractPalette(
  image: string,
  options: Pick<ColorDoc, "count" | "colorSpace" | "ignoreWhite">,
  keep: readonly PaletteColor[] = [],
): Promise<PaletteColor[]> {
  const [{ getPaletteSync }, img] = await Promise.all([
    import("colorthief"),
    loadImage(image),
  ]);
  const palette = getPaletteSync(img, {
    colorCount: options.count,
    colorSpace: options.colorSpace,
    ignoreWhite: options.ignoreWhite,
    quality: 2,
  });
  if (!palette?.length) throw new Error("No colours found in this image.");
  const total = palette.reduce((sum, c) => sum + c.population, 0) || 1;
  const ids = new Map(keep.map((c) => [c.hex, c.id]));
  const seen = new Set<string>();
  return palette
    .map((c) => ({ hex: c.hex().toLowerCase(), share: c.population / total }))
    .sort((a, b) => b.share - a.share)
    .filter((c) => !seen.has(c.hex) && seen.add(c.hex))
    .slice(0, options.count)
    .map((c) => ({ id: ids.get(c.hex) ?? newColorId(), ...c }));
}

/** The palette as CSS custom properties: `--color-1: #…;`. */
export function paletteCss(doc: Pick<ColorDoc, "colors">, prefix = "color") {
  const lines = doc.colors.map((c, i) => `  --${prefix}-${i + 1}: ${c.hex};`);
  return `:root {\n${lines.join("\n")}\n}\n`;
}

/** Readable text colour (near-black or white) for a swatch of `hex`. */
export function inkOn(hex: string) {
  return colord(hex).isLight() ? "#0b0f10" : "#ffffff";
}
