import {
  AUDIO_ACCEPT,
  AUDIO_FORMATS,
  audioFormatOf,
  isAudioProject,
  sniffAudioFormat,
} from "@/lib/audio-formats";
import {
  IMAGE_ACCEPT,
  IMAGE_FORMATS,
  imageFormatOf,
  sniffImageFormat,
} from "@/lib/image-formats";

import { AGENT_FILE_NAME, isAgentFileName } from "@/lib/agent-file";
import {
  type FileKind,
  KIND_IDS,
  KINDS,
  type KindDef,
} from "@/lib/kind-registry";

export type { FileKind } from "@/lib/kind-registry";

/**
 * Constant file names with a built-in, read-only view of the app itself:
 * `app.info` lists every supported extension, `app.state` draws the live
 * Redux store. Matched by full name, like `.env`.
 */
export const APP_FILES = {
  info: "app.info",
  state: "app.state",
  keymap: "app.keymap",
} as const;

const APP_FILE_KIND: Record<string, FileKind> = {
  [APP_FILES.info]: "appinfo",
  [APP_FILES.state]: "appstate",
  [APP_FILES.keymap]: "keymap",
};

/** `app.info` / `app.state` (case-insensitive). */
export function isAppFileName(name: string) {
  return name.trim().toLowerCase() in APP_FILE_KIND;
}

/** Extension → kind, built from the registry. */
const EXT_KIND: Record<string, FileKind> = Object.fromEntries(
  KIND_IDS.flatMap((kind) => KINDS[kind].exts.map((ext) => [ext, kind])),
);

/** Every extension that opens in a dedicated editor, with its kind. */
export const EXTENSION_KINDS: ReadonlyArray<{ ext: string; kind: FileKind }> =
  Object.entries(EXT_KIND).map(([ext, kind]) => ({ ext, kind }));

/** `.env`, `.env.local`, `.env.production`, … — dotenv files by name. */
export function isEnvName(name: string) {
  return /^\.env(\.[^./\\]+)*$/i.test(name.trim());
}

/** Kinds whose content is stored as bytes rather than a string. */
export const BINARY_KINDS: ReadonlySet<FileKind> = new Set(
  KIND_IDS.filter((kind) => (KINDS[kind] as KindDef).binary),
);

/** Kinds whose content the app writes itself: no version history. */
const UNVERSIONED: ReadonlySet<FileKind> = new Set(["appinfo", "appstate"]);

/** Whether saves of this file are kept in its version history. */
export function isVersioned(name: string) {
  return !UNVERSIONED.has(kindOf(name));
}

/** Extensions a user may create from the explorer (blank files). */
export const CREATABLE_EXTENSIONS: string[] = KIND_IDS.flatMap(
  (kind) => (KINDS[kind] as KindDef).create ?? [],
);

/**
 * The creatable extensions minus those of switched-off kinds (see the
 * Extensions list in `app.info`).
 */
export function creatableExtensions(disabled?: ReadonlySet<FileKind>) {
  if (!disabled?.size) return CREATABLE_EXTENSIONS;
  return CREATABLE_EXTENSIONS.filter((ext) => !disabled.has(EXT_KIND[ext]));
}

/**
 * Complete names to offer while a new file's name is typed: `hello_world`
 * → `hello_world.md`, `.docx`, `.xlsx`, …; `notes.c` → `notes.csv`. Empty once
 * the name already ends in a supported extension.
 */
export function suggestFileNames(
  rawName: string,
  disabled?: ReadonlySet<FileKind>,
) {
  const typed = rawName.trim().toLowerCase();
  const appFiles =
    typed.length >= 3
      ? [...Object.values(APP_FILES), AGENT_FILE_NAME].filter(
          (name) => name.startsWith(typed) && name !== typed,
        )
      : [];
  if (isAppFileName(typed) || isAgentFileName(typed)) return [];
  return [...appFiles, ...completeName(rawName, creatableExtensions(disabled))];
}

/**
 * Base + each extension that starts with what was typed after the last dot.
 * Empty once the name already ends in a known extension.
 */
function completeName(rawName: string, extensions: readonly string[]) {
  const name = rawName.trim();
  const dot = name.lastIndexOf(".");
  if (!name || dot === 0) return [];
  const base = dot > 0 ? name.slice(0, dot) : name;
  const typed = dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
  if (!base || typed in EXT_KIND || extensions.includes(typed)) return [];
  return extensions
    .filter((ext) => ext.startsWith(typed))
    .map((ext) => `${base}.${ext}`);
}

/**
 * Extensions a file may take on rename without breaking what is stored: its
 * own first, then — for text files only — the other text types. Word, Excel
 * and PDF hold bytes, so they keep their own extension.
 */
export function renameExtensions(currentName: string) {
  const own = extensionOf(currentName);
  const known = own in EXT_KIND;
  if (BINARY_KINDS.has(kindOf(currentName))) return known ? [own] : [];
  const text = CREATABLE_EXTENSIONS.filter(
    (ext) => !BINARY_KINDS.has(EXT_KIND[ext] ?? "text"),
  );
  return known ? [own, ...text.filter((ext) => ext !== own)] : text;
}

/**
 * The rename counterpart of {@link suggestFileNames}: `report` while renaming
 * `notes.md` offers `report.md` first, then the other text types. Dotfiles
 * such as `.env` and the unchanged name get no list.
 */
export function suggestRenameNames(currentName: string) {
  const extensions = renameExtensions(currentName);
  return (rawName: string) =>
    rawName.trim() === currentName || isEnvName(currentName)
      ? []
      : completeName(rawName, extensions);
}

export const IMPORT_ACCEPT: Record<string, string[]> = {
  "text/markdown": [".md", ".markdown"],
  "text/plain": [".txt", ".log", ".regex", ".random", ".math"],
  "text/csv": [".csv"],
  "application/schema+json": [".schema"],
  "text/vnd.mermaid": [".mermaid", ".mmd"],
  "application/vnd.note-editor.calendar+json": [".calendar"],
  "application/vnd.note-editor.kanban+json": [".kanban"],
  "application/vnd.note-editor.qr+json": [".qr"],
  "application/vnd.note-editor.color+json": [".color"],
  "application/vnd.note-editor.theme+json": [".theme"],
  "application/vnd.note-editor.timer+json": [".timer"],
  "application/vnd.note-editor.bookmark+json": [".bookmark"],
  "application/vnd.note-editor.pptx+json": [".pptx"],
  "application/vnd.note-editor.chat+json": [".chat"],
  "application/vnd.note-editor.canvas+json": [".canvas"],
  "application/vnd.note-editor.moodboard+json": [".moodboard"],
  "application/vnd.note-editor.prompter+json": [".prompter"],
  "application/vnd.note-editor.responsive+json": [".responsive"],
  "application/vnd.note-editor.chart+json": [".chart"],
  "application/json": [".json"],
  "application/yaml": [".yaml", ".yml"],
  "application/toml": [".toml"],
  "application/sql": [".sql"],
  "application/vnd.note-editor.tsp+typescript": [".tsp"],
  "text/x-diff": [".diff", ".patch"],
  "application/vnd.note-editor.link+json": [".link"],
  "application/vnd.note-editor.logger+json": [".logger"],
  "application/vnd.note-editor.storage+json": [".storage"],
  "text/x-dotenv": [".env"],
  "application/vnd.note-editor.api-keys+json": [".gemini", ".openrouter"],
  "application/pdf": [".pdf"],
  "application/vnd.note-editor.chunkpdf+json": [".chunkpdf"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [
    ".docx",
  ],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [
    ".xlsx",
  ],
  "application/vnd.ms-excel": [".xls"],
  "application/vnd.note-editor.image": [".img"],
  // Image files import as `.img` (see `importFiles`).
  ...IMAGE_ACCEPT,
  "application/vnd.note-editor.audio": [".audio"],
  // Audio files import as `.audio`, the same way.
  ...AUDIO_ACCEPT,
};

export function extensionOf(name: string) {
  const dot = name.lastIndexOf(".");
  if (dot > 0) return name.slice(dot + 1).toLowerCase();
  // A dotfile such as `.env` is its own type.
  return dot === 0 ? name.slice(1).toLowerCase() : "";
}

/** Name without its extension, used to pre-select text on rename. */
export function baseNameLength(name: string) {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? dot : name.length;
}

export function kindOf(name: string): FileKind {
  if (isEnvName(name)) return "env";
  const appKind = APP_FILE_KIND[name.trim().toLowerCase()];
  if (appKind) return appKind;
  return EXT_KIND[extensionOf(name)] ?? "text";
}

export function isImportable(name: string) {
  return (
    isEnvName(name) ||
    extensionOf(name) in EXT_KIND ||
    imageFormatOf(name) !== null ||
    audioFormatOf(name) !== null
  );
}

export function mimeOf(name: string) {
  return KINDS[kindOf(name)].mime;
}

/**
 * Name and type a file downloads under. An `.img` file downloads as the
 * image it holds — `photo.img` with PNG bytes → `photo.png` — and an
 * `.audio` file holding one plain sound as that sound — `song.audio` with
 * MP3 bytes → `song.mp3`. (A clip list needs joining first: use
 * {@link downloadPayload}.)
 */
export function downloadTarget(
  name: string,
  content: string | ArrayBuffer | null,
) {
  if (kindOf(name) === "image" && content instanceof ArrayBuffer) {
    const format = sniffImageFormat(content);
    if (format) {
      const base = name.slice(0, baseNameLength(name));
      return {
        name: `${base}.${IMAGE_FORMATS[format].ext}`,
        mime: IMAGE_FORMATS[format].mime,
      };
    }
  }
  if (kindOf(name) === "audio" && content instanceof ArrayBuffer) {
    const format = sniffAudioFormat(content);
    if (format) {
      const base = name.slice(0, baseNameLength(name));
      return {
        name: `${base}.${AUDIO_FORMATS[format].ext}`,
        mime: AUDIO_FORMATS[format].mime,
      };
    }
  }
  return { name, mime: mimeOf(name) };
}

/**
 * Everything a download saves: {@link downloadTarget}'s name and type, plus
 * the bytes. An `.audio` clip list is joined first, in the format picked in
 * its editor (`song.audio` → `song.mp3`); the audio libraries load only
 * then. If joining fails the `.audio` file itself is saved.
 */
export async function downloadPayload(
  name: string,
  content: string | ArrayBuffer | null,
): Promise<{ name: string; mime: string; content: string | ArrayBuffer }> {
  if (
    kindOf(name) === "audio" &&
    content instanceof ArrayBuffer &&
    isAudioProject(content)
  ) {
    try {
      const { mixdownBytes } = await import("@/lib/audio-mix");
      const mixed = await mixdownBytes(content, name);
      if (mixed) {
        const info = AUDIO_FORMATS[mixed.format];
        return {
          name: `${name.slice(0, baseNameLength(name))}.${info.ext}`,
          mime: info.mime,
          content: mixed.bytes,
        };
      }
    } catch (error) {
      console.error(`Could not join the clips of ${name}:`, error);
    }
  }
  return { ...downloadTarget(name, content), content: content ?? "" };
}

/** Display name per kind, in registry order. */
export const KIND_LABEL = Object.fromEntries(
  KIND_IDS.map((kind) => [kind, KINDS[kind].label]),
) as Record<FileKind, string>;
