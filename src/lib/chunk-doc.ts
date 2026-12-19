import { baseNameLength, mimeOf } from "@/lib/file-types";

/**
 * A `.chunkpdf` file: how to cut a PDF into smaller ones. Only the settings
 * are stored. The PDF itself and its chunks stay in memory until the page
 * reloads (`chunk-runtime.ts`), so a 300 MB PDF never lands in the workspace,
 * its history or its backups.
 */
export type ChunkDoc = {
  /** Largest size of a chunk, in megabytes. */
  maxMb: number;
  /** The PDF picked last, to ask for it by name after a reload. */
  source: { name: string; size: number } | null;
};

export const PDF_MIME = mimeOf("a.pdf");

/** Size a new chunk file starts with, in megabytes. */
const DEFAULT_MB = 50;
export const PRESETS_MB = [10, 25, 50, 100];

/**
 * Decimal, as Finder and most upload limits count. Where a limit means
 * 1024 × 1024 instead, chunks come out a little under it, never over.
 */
export const BYTES_PER_MB = 1_000_000;
export const MIN_MB = 0.1;

export function serializeChunkDoc(doc: ChunkDoc) {
  return `${JSON.stringify(doc, null, 2)}\n`;
}

/** Starter content for a new chunk file. */
export function blankChunkDoc() {
  return serializeChunkDoc({ maxMb: DEFAULT_MB, source: null });
}

/** Reads a stored chunk file; anything unreadable starts from the defaults. */
export function parseChunkDoc(text: string): ChunkDoc {
  try {
    const raw = JSON.parse(text) as Partial<ChunkDoc> | null;
    const { maxMb, source } = raw ?? {};
    return {
      maxMb: typeof maxMb === "number" && maxMb >= MIN_MB ? maxMb : DEFAULT_MB,
      source:
        typeof source?.name === "string" && typeof source.size === "number"
          ? { name: source.name, size: source.size }
          : null,
    };
  } catch {
    return { maxMb: DEFAULT_MB, source: null };
  }
}

/** A typed size in megabytes; null when it is not a usable one. */
export function parseMb(text: string): number | null {
  const value = Number(text.trim().replace(",", "."));
  return text.trim() && Number.isFinite(value) && value >= MIN_MB
    ? value
    : null;
}

/** `840 KB`, `49.5 MB`, `1.20 GB` — decimal, like {@link BYTES_PER_MB}. */
export function formatSize(bytes: number) {
  if (bytes < BYTES_PER_MB) return `${Math.ceil(bytes / 1000)} KB`;
  const mb = bytes / BYTES_PER_MB;
  return mb < 1000 ? `${mb.toFixed(1)} MB` : `${(mb / 1000).toFixed(2)} GB`;
}

/** `report.pdf` → `report`. */
export function baseName(name: string) {
  return name.slice(0, baseNameLength(name)) || "document";
}

/** `report-part-02.pdf`, padded so the parts sort in order. */
export function chunkName(source: string, index: number, total: number) {
  const digits = Math.max(2, String(total).length);
  const part = String(index + 1).padStart(digits, "0");
  return `${baseName(source)}-part-${part}.pdf`;
}
