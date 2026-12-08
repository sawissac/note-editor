/**
 * Pictures for `.moodboard` files: turning a file, a paste or a dropped web
 * image into the compact `data:image/…` URL a tile stores, and pulling a
 * palette out of the board's pictures.
 *
 * Decoding goes through the image pane's tools (`@/lib/image-tools`), so
 * HEIC and TIFF work too; big pictures are scaled with pica. Both, and
 * colorthief, load on first use.
 */
import { extractPalette } from "@/lib/color-doc";
import {
  IMAGE_FORMATS,
  type ImageFormat,
  imageFormatOf,
  sniffImageFormat,
} from "@/lib/image-formats";
import type { MoodImage } from "@/lib/moodboard-doc";

/** Longest side a stored picture keeps; a tile never shows it bigger. */
const MAX_SIDE = 1600;
/** Pictures at most this big (and {@link MAX_SIDE}) are kept as they are. */
const KEEP_BYTES = 600 * 1024;
/** Animated GIFs and SVGs are kept up to this size, to stay animated / sharp. */
const KEEP_VECTOR_BYTES = 1.5 * 1024 * 1024;
/** Formats every browser shows in an `<img>`. */
const SHOWABLE: ReadonlySet<ImageFormat> = new Set([
  "png",
  "jpeg",
  "webp",
  "gif",
  "svg",
]);

export type MoodPicture = Pick<MoodImage, "src" | "width" | "height">;

/** Whether `file` looks like a picture (HEIC often comes without a type). */
export function isImageFile(file: File) {
  return file.type.startsWith("image/") || imageFormatOf(file.name) !== null;
}

function dataUrlOf(bytes: ArrayBuffer, mime: string) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.readAsDataURL(new Blob([bytes], { type: mime }));
  });
}

/** WebP where the browser writes it; else PNG (keeps alpha) or JPEG. */
function encode(canvas: HTMLCanvasElement, alpha: boolean) {
  const webp = canvas.toDataURL("image/webp", 0.86);
  if (webp.startsWith("data:image/webp")) return webp;
  return alpha
    ? canvas.toDataURL("image/png")
    : canvas.toDataURL("image/jpeg", 0.86);
}

/**
 * Image bytes of any format the image pane reads → a storable picture.
 * Small PNG / JPEG / WebP files are kept byte for byte, GIFs and SVGs up to
 * 1.5 MB too (so they stay animated / sharp); the rest is scaled to
 * {@link MAX_SIDE} and re-encoded.
 */
export async function readMoodPicture(
  bytes: ArrayBuffer,
): Promise<MoodPicture> {
  const format = sniffImageFormat(bytes);
  if (!format) throw new Error("That file is not a picture this app can read.");
  const { decodeImage, fitWithin } = await import("@/lib/image-tools");
  const { canvas, vectorScale } = await decodeImage(bytes, format);
  const width = Math.round(canvas.width / vectorScale);
  const height = Math.round(canvas.height / vectorScale);
  const keep =
    SHOWABLE.has(format) &&
    (format === "gif" || format === "svg"
      ? bytes.byteLength <= KEEP_VECTOR_BYTES
      : bytes.byteLength <= KEEP_BYTES && Math.max(width, height) <= MAX_SIDE);
  if (keep) {
    return {
      src: await dataUrlOf(bytes, IMAGE_FORMATS[format].mime),
      width: width || 1,
      height: height || 1,
    };
  }
  const small = await fitWithin(canvas, MAX_SIDE);
  return {
    src: encode(small, IMAGE_FORMATS[format].alpha),
    width: small.width,
    height: small.height,
  };
}

/**
 * A picture from the web (an image dragged in from another page). Most
 * sites refuse such reads (CORS); the caller then keeps it as a link.
 */
export async function fetchMoodPicture(url: string): Promise<MoodPicture> {
  const response = await fetch(url, { mode: "cors" });
  if (!response.ok) throw new Error(`The site answered ${response.status}.`);
  return readMoodPicture(await response.arrayBuffer());
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not read a picture."));
    img.src = src;
  });
}

/** Pictures in one palette scan; more add little but cost time. */
const MAX_SCANNED = 24;
/** Side of each picture's cell in the scanned collage. */
const CELL = 120;

/**
 * The `count` dominant colours of `pictures` together, biggest share first
 * (`#rrggbb`). The pictures are drawn as one collage, each filling an equal
 * cell, so a large photo does not drown out the others.
 */
export async function picturesPalette(
  pictures: readonly Pick<MoodImage, "src">[],
  count: number,
): Promise<string[]> {
  const list = pictures.slice(0, MAX_SCANNED);
  if (!list.length) return [];
  const options = { count, colorSpace: "oklch", ignoreWhite: false } as const;
  if (list.length === 1) {
    // One picture: scan it whole, uncropped.
    return (await extractPalette(list[0].src, options)).map((c) => c.hex);
  }
  const images = await Promise.all(list.map((p) => loadImage(p.src)));
  const cols = Math.ceil(Math.sqrt(images.length));
  const rows = Math.ceil(images.length / cols);
  const collage = document.createElement("canvas");
  collage.width = cols * CELL;
  collage.height = rows * CELL;
  const ctx = collage.getContext("2d");
  if (!ctx) throw new Error("Could not read the pictures.");
  images.forEach((img, i) => {
    const w = img.naturalWidth || CELL;
    const h = img.naturalHeight || CELL;
    // Cover the cell: crop the longer side around the centre.
    const side = Math.min(w, h);
    ctx.drawImage(
      img,
      (w - side) / 2,
      (h - side) / 2,
      side,
      side,
      (i % cols) * CELL,
      Math.floor(i / cols) * CELL,
      CELL,
      CELL,
    );
  });
  // Empty cells stay transparent, which colorthief skips.
  const colors = await extractPalette(collage.toDataURL("image/png"), options);
  return colors.map((c) => c.hex);
}
