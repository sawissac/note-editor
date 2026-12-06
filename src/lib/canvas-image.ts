/**
 * Pictures for the canvas board: reading an uploaded / pasted / dropped file
 * into a compact `data:image/…` URL, and a small cache of decoded images so
 * a board rebuild does not decode them again.
 */

/** Longest side kept when a picture is embedded; bigger ones are scaled. */
const MAX_SIDE = 2048;
/** Files above this size are re-encoded even when small enough in pixels. */
const MAX_BYTES = 1.5 * 1024 * 1024;

export type CanvasPicture = { src: string; width: number; height: number };

const readDataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("read failed"));
    reader.readAsDataURL(blob);
  });

const decode = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("not a readable image"));
    img.src = src;
  });

/**
 * `file` as an embeddable picture. Large photos are scaled down to
 * {@link MAX_SIDE} and re-encoded (PNG keeps transparency, the rest JPEG)
 * so the `.canvas` file stays small. SVG and GIF are kept as they are.
 */
export async function readCanvasPicture(file: Blob): Promise<CanvasPicture> {
  if (!file.type.startsWith("image/")) throw new Error("not an image");
  const original = await readDataUrl(file);
  const img = await decode(original);
  const width = img.naturalWidth || 300;
  const height = img.naturalHeight || 150;
  const keep =
    file.type === "image/svg+xml" ||
    file.type === "image/gif" ||
    (Math.max(width, height) <= MAX_SIDE && file.size <= MAX_BYTES);
  if (keep) {
    cache.set(original, img);
    return { src: original, width, height };
  }
  const ratio = Math.min(1, MAX_SIDE / Math.max(width, height));
  const out = document.createElement("canvas");
  out.width = Math.max(1, Math.round(width * ratio));
  out.height = Math.max(1, Math.round(height * ratio));
  const ctx = out.getContext("2d");
  if (!ctx) return { src: original, width, height };
  ctx.drawImage(img, 0, 0, out.width, out.height);
  const src =
    file.type === "image/png"
      ? out.toDataURL("image/png")
      : out.toDataURL("image/jpeg", 0.88);
  return { src, width: out.width, height: out.height };
}

const cache = new Map<string, HTMLImageElement>();
const CACHE_LIMIT = 64;

/**
 * The decoded image for `src`. Calls `ready` at once when it is already
 * decoded, otherwise once it loads.
 */
export function loadCanvasImage(
  src: string,
  ready: (img: HTMLImageElement) => void,
) {
  let img = cache.get(src);
  if (!img) {
    if (cache.size >= CACHE_LIMIT) {
      cache.delete(cache.keys().next().value as string);
    }
    img = new Image();
    img.src = src;
    cache.set(src, img);
  }
  if (img.complete && img.naturalWidth) {
    ready(img);
    return;
  }
  const loaded = img;
  loaded.addEventListener("load", () => ready(loaded), { once: true });
}
