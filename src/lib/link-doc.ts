import type { DataTargetId } from "@/lib/convert-targets";
import { extensionOf, isEnvName, kindOf } from "@/lib/file-types";

/**
 * A `.link` file keeps one data file in step with others: it names a
 * **source** (`.env`, `.json`, `.toml`, `.yaml`, `.yml`) and any number of
 * **targets** of those same types, by file id. Whenever the source changes, every
 * target is re-written from it, converted to the target's own format — so one
 * `config.json` can feed `config.yaml`, `config.toml` and `.env` at once.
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

/**
 * The format a file is written in, or null when it is not one a `.link` file
 * reads or writes. `.yml` and `.yaml` stay apart so a target keeps its own
 * extension's flavour.
 */
export function generateFormat(name: string): DataTargetId | null {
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
    default:
      return null;
  }
}

/** `.env`, `.json`, `.toml`, `.yaml`, `.yml` — what a `.link` file can use. */
export function isGeneratable(name: string) {
  return generateFormat(name) !== null;
}

/** Every format a target can take, in the order "New target" offers them. */
export const GENERATE_FORMATS: readonly DataTargetId[] = [
  "json",
  "yaml",
  "yml",
  "toml",
  "env",
];
