import type { ConvertTargetId, DataTargetId } from "@/lib/convert-targets";
import { extensionOf, isEnvName, kindOf } from "@/lib/file-types";

/**
 * A `.link` file keeps one file in step with others: it names a **source**
 * and any number of **targets**, by file id. Whenever the source changes,
 * every target is re-written from it, converted to the target's own format:
 *
 * - `.env` / `.json` / `.toml` / `.yaml` / `.yml` feed one another — one
 *   `config.json` can keep `config.yaml`, `config.toml` and `.env` current;
 * - a `.math` sheet writes `.md` files: every expression and its answer;
 * - a `.md` file writes `.md` copies of itself;
 * - a `.calendar` writes what its "Convert to" menu offers: `.md` (agenda),
 *   `.csv` (event table) and `.mermaid` (timeline).
 */
export type LinkDoc = {
  /** File id of the file everything is generated from. */
  source: string | null;
  /** File ids written on "Generate", in the order they were picked. */
  targets: string[];
};

export const EMPTY_LINK: LinkDoc = { source: null, targets: [] };

export function serializeLink(doc: LinkDoc) {
  return `${JSON.stringify(doc, null, 2)}\n`;
}

/** Starter content for a new `.link` file: nothing picked yet. */
export const BLANK_LINK = serializeLink(EMPTY_LINK);

/** Reads a stored `.link`; anything unreadable starts empty. */
export function parseLink(text: string): LinkDoc {
  try {
    const raw = JSON.parse(text) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") return { ...EMPTY_LINK };
    const source = typeof raw.source === "string" ? raw.source : null;
    const targets = Array.isArray(raw.targets)
      ? [
          ...new Set(
            raw.targets.filter(
              (t): t is string => typeof t === "string" && t !== source,
            ),
          ),
        ]
      : [];
    return { source, targets };
  } catch {
    return { ...EMPTY_LINK };
  }
}

/** What a target can be written as. */
export type LinkTargetFormat = DataTargetId | "md" | "csv" | "mermaid";
/**
 * What a `.link` file reads or writes. `.math` and `.calendar` are sources
 * only; `.csv` and `.mermaid` are targets only.
 */
export type LinkFormat = LinkTargetFormat | "math" | "calendar";

/** The data formats — any one of them generates any other. */
export const DATA_FORMATS: readonly DataTargetId[] = [
  "json",
  "yaml",
  "yml",
  "toml",
  "env",
];

const isDataFormat = (format: LinkFormat): format is DataTargetId =>
  (DATA_FORMATS as readonly string[]).includes(format);

/**
 * The format a file is written in, or null when it is not one a `.link` file
 * reads or writes. `.yml` and `.yaml` stay apart so a target keeps its own
 * extension's flavour.
 */
export function linkFormat(name: string): LinkFormat | null {
  if (isEnvName(name)) return "env";
  switch (kindOf(name)) {
    case "env":
      return "env";
    case "json":
      return "json";
    case "toml":
      return "toml";
    case "yaml":
      return extensionOf(name) === "yml" ? "yml" : "yaml";
    case "markdown":
      return "md";
    case "math":
      return "math";
    case "calendar":
      return "calendar";
    case "csv":
      return "csv";
    case "mermaid":
      return "mermaid";
    default:
      return null;
  }
}

/** Whether a `.link` file can use `name` as a source or a target. */
export function isLinkable(name: string) {
  return linkFormat(name) !== null;
}

/**
 * Target formats a source of `format` generates, in the order "New target"
 * offers them: data files feed one another, a `.math` sheet becomes
 * Markdown (every expression and its answer), a `.md` file is mirrored, a
 * `.calendar` becomes its agenda, event table and timeline. Target-only
 * formats (`.csv`, `.mermaid`) generate nothing.
 */
export function targetFormatsOf(
  format: LinkFormat | null,
): readonly LinkTargetFormat[] {
  if (!format) return [];
  if (isDataFormat(format)) return DATA_FORMATS;
  if (format === "calendar") return CALENDAR_TARGETS;
  if (format === "csv" || format === "mermaid") return [];
  return ["md"];
}

const CALENDAR_TARGETS: readonly LinkTargetFormat[] = ["md", "csv", "mermaid"];

/** Whether a file named `name` can be picked as a `.link` source. */
export function canBeSource(name: string) {
  return targetFormatsOf(linkFormat(name)).length > 0;
}

/** Whether a file named `target` can be generated from one named `source`. */
export function canGenerate(source: string, target: string) {
  const to = linkFormat(target);
  return (
    to !== null &&
    (targetFormatsOf(linkFormat(source)) as readonly LinkFormat[]).includes(to)
  );
}

/**
 * The converter (`data-convert.ts`) target that writes `format`. `.mermaid`
 * comes only from a calendar, as its timeline.
 */
export function convertIdOf(format: LinkTargetFormat): ConvertTargetId {
  return format === "mermaid" ? "mermaid-timeline" : format;
}

/** Whether a target is a verbatim copy of its source (`.md` → `.md`). */
export function isMirror(source: LinkFormat, target: LinkTargetFormat) {
  return source === target && !isDataFormat(source);
}

/** Every file type a `.link` file can use, as the picker lists them. */
export const LINKABLE_EXTENSIONS =
  ".env .json .toml .yaml .yml .math .md .calendar .csv .mermaid";
