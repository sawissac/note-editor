/**
 * The file-type registry: one entry per editor surface, holding everything
 * about a type that is plain data — its name, the extensions that open it,
 * which of them a new file may take, how it is stored and downloaded,
 * whether it has an edit / view toggle, and whether it may be switched off.
 *
 * `file-types.ts` derives its lookup tables from here. The parts that need
 * React live next to the UI and are keyed by the same ids, so TypeScript
 * flags a type that is missing from any of them:
 *
 * - editor pane — `src/features/editors/pane-registry.tsx`
 * - icon + tint — `src/lib/file-icons.tsx`
 * - libraries — `src/lib/kind-libraries.ts`
 * - starter content — `src/lib/blank-documents.ts` (empty when absent)
 *
 * Order matters: it is the order of the "new file" completions and of the
 * type list in `app.info`.
 */

/** What a file type declares about itself. */
export type KindDef = {
  /** Display name: "Markdown", "Slides", … */
  label: string;
  /** One line for the extensions list in `app.info`. */
  summary: string;
  /** Download MIME type. */
  mime: string;
  /** Every extension that opens it, without the dot. */
  exts: readonly string[];
  /** The subset a new file may be created with, in completion order. */
  create?: readonly string[];
  /** Stored as bytes (ArrayBuffer) rather than a string. */
  binary?: boolean;
  /**
   * Has an edit / view toggle in the file bar; the value is the mode a
   * freshly opened file starts in.
   */
  modes?: "edit" | "view";
  /**
   * Always on: the app relies on it (plain text is the fallback for unknown
   * names; the `app.*` files are the app's own views).
   */
  core?: boolean;
};

export const KINDS = {
  markdown: {
    label: "Markdown",
    summary: "Rich-text notes with tables, code and math",
    mime: "text/markdown",
    exts: ["md", "markdown"],
    create: ["md"],
    core: true,
  },
  docx: {
    label: "Word",
    summary: "Word documents, edited in place",
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    exts: ["docx"],
    create: ["docx"],
    binary: true,
  },
  xlsx: {
    label: "Excel",
    summary: "Spreadsheets with formulas and sheets",
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    exts: ["xlsx", "xlsm", "xls"],
    create: ["xlsx"],
    binary: true,
    modes: "edit",
  },
  pdf: {
    label: "PDF",
    summary: "Annotate, sign, fill and redact PDFs",
    mime: "application/pdf",
    exts: ["pdf"],
    create: ["pdf"],
    binary: true,
    modes: "edit",
  },
  chunkpdf: {
    label: "Chunk PDF",
    summary: "Split a large PDF into chunks of a chosen size",
    mime: "application/json",
    exts: ["chunkpdf"],
    create: ["chunkpdf"],
  },
  csv: {
    label: "CSV",
    summary: "Sortable table with a raw text editor",
    mime: "text/csv",
    exts: ["csv"],
    create: ["csv"],
    modes: "view",
  },
  json: {
    label: "JSON",
    summary: "Editor with error checking and Format",
    mime: "application/json",
    exts: ["json"],
    create: ["json"],
  },
  yaml: {
    label: "YAML",
    summary: "Editor with error checking and Format",
    mime: "application/yaml",
    exts: ["yaml", "yml"],
    create: ["yaml", "yml"],
  },
  toml: {
    label: "TOML",
    summary: "Editor with error checking and Format",
    mime: "application/toml",
    exts: ["toml"],
    create: ["toml"],
  },
  sql: {
    label: "SQL",
    summary: "Run queries in an in-browser SQLite",
    mime: "application/sql",
    exts: ["sql"],
    create: ["sql"],
  },
  tsp: {
    label: "TypeScript playground",
    summary: "Type-checked TypeScript you can run",
    mime: "text/plain",
    exts: ["tsp"],
    create: ["tsp"],
  },
  env: {
    label: "Environment",
    summary: "dotenv variables with error checking",
    mime: "text/plain",
    exts: ["env"],
    create: ["env"],
  },
  apikeys: {
    label: "API keys",
    summary: "Keys the chat uses for Gemini / OpenRouter",
    mime: "application/json",
    exts: ["gemini", "openrouter"],
    create: ["gemini", "openrouter"],
  },
  prompt: {
    label: "Prompts",
    summary: "Named system prompts for chats",
    mime: "application/json",
    exts: ["prompt"],
    create: ["prompt"],
  },
  regex: {
    label: "Regex",
    summary: "Regex tester with live matches",
    mime: "text/plain",
    exts: ["regex"],
    create: ["regex"],
  },
  math: {
    label: "Math",
    summary: "Calculation sheet with graphs",
    mime: "text/plain",
    exts: ["math"],
    create: ["math"],
  },
  diff: {
    label: "Diff",
    summary: "Compare two files side by side",
    mime: "text/x-diff",
    exts: ["diff", "patch"],
    create: ["diff"],
  },
  link: {
    label: "Link",
    summary: "Keep generated files in step with a source",
    mime: "application/json",
    exts: ["link"],
    create: ["link"],
  },
  logger: {
    label: "Logger",
    summary: "Record what happens to files into a .log",
    mime: "application/json",
    exts: ["logger"],
    create: ["logger"],
  },
  storage: {
    label: "Cloud storage",
    summary: "Upload and sync files with your own Supabase project",
    mime: "application/json",
    exts: ["storage"],
    create: ["storage"],
  },
  schema: {
    label: "JSON Schema",
    summary: "Visual schema builder with a raw editor",
    mime: "application/json",
    exts: ["schema"],
    create: ["schema"],
    modes: "view",
  },
  mermaid: {
    label: "Mermaid",
    summary: "Diagrams from text, with a live preview",
    mime: "text/vnd.mermaid",
    exts: ["mermaid", "mmd"],
    create: ["mermaid", "mmd"],
    modes: "view",
  },
  calendar: {
    label: "Calendar",
    summary: "Day, week, month and year views",
    mime: "application/json",
    exts: ["calendar"],
    create: ["calendar"],
  },
  kanban: {
    label: "Kanban",
    summary: "Board with cards you drag between columns",
    mime: "application/json",
    exts: ["kanban"],
    create: ["kanban"],
  },
  qr: {
    label: "QR code",
    summary: "QR designer with image export",
    mime: "application/json",
    exts: ["qr"],
    create: ["qr"],
  },
  color: {
    label: "Color palette",
    summary: "Palettes, picked or pulled from images",
    mime: "application/json",
    exts: ["color"],
    create: ["color"],
  },
  theme: {
    label: "Theme",
    summary: "Colour themes for the whole app",
    mime: "application/json",
    exts: ["theme"],
    create: ["theme"],
  },
  timer: {
    label: "Timer",
    summary: "Several timers, together or as a queue",
    mime: "application/json",
    exts: ["timer"],
    create: ["timer"],
  },
  random: {
    label: "Random picker",
    summary: "Draw values from a list",
    mime: "text/plain",
    exts: ["random"],
    create: ["random"],
    modes: "edit",
  },
  bookmark: {
    label: "Bookmarks",
    summary: "Links with tags, folders and previews",
    mime: "application/json",
    exts: ["bookmark"],
    create: ["bookmark"],
  },
  pptx: {
    label: "Slides",
    summary: "Slide editor; present or export",
    mime: "application/json",
    exts: ["pptx"],
    create: ["pptx"],
  },
  chat: {
    label: "Chat",
    summary: "Chat with Gemini or OpenRouter",
    mime: "application/json",
    exts: ["chat"],
    create: ["chat"],
  },
  canvas: {
    label: "Canvas",
    summary: "Whiteboard: pen, shapes, arrows, text",
    mime: "application/json",
    exts: ["canvas"],
    create: ["canvas"],
  },
  moodboard: {
    label: "Moodboard",
    summary: "Pictures, colours, words and links on a wall",
    mime: "application/json",
    exts: ["moodboard"],
    create: ["moodboard"],
  },
  prompter: {
    label: "Prompter",
    summary: "Chain prompt notes into one Markdown prompt",
    mime: "application/json",
    exts: ["prompter"],
    create: ["prompter"],
  },
  responsive: {
    label: "Responsive",
    summary: "Live websites on phone, tablet and desktop screens",
    mime: "application/json",
    exts: ["responsive"],
    create: ["responsive"],
  },
  chart: {
    label: "Chart",
    summary: "Bar, line, histogram, scatter and pie charts from CSV files",
    mime: "application/json",
    exts: ["chart"],
    create: ["chart"],
  },
  image: {
    label: "Image",
    summary: "Crop, resize, adjust and convert images",
    mime: "application/octet-stream",
    exts: ["img"],
    create: ["img"],
    binary: true,
  },
  audio: {
    label: "Audio",
    summary: "Record, cut, reorder and join audio clips",
    mime: "application/octet-stream",
    exts: ["audio"],
    create: ["audio"],
    binary: true,
  },
  text: {
    label: "Plain text",
    summary: "Plain text with a string builder; also opens unknown types",
    mime: "text/plain",
    exts: ["txt", "log"],
    create: ["txt", "log"],
    core: true,
  },
  appinfo: {
    label: "App info",
    summary: "Every file type and its libraries",
    mime: "application/json",
    exts: [],
    core: true,
  },
  appstate: {
    label: "App state",
    summary: "The live app store, drawn as a tree",
    mime: "application/json",
    exts: [],
    core: true,
  },
  keymap: {
    label: "Keyboard shortcuts",
    summary: "Your own key bindings",
    mime: "application/json",
    exts: [],
    core: true,
  },
} as const satisfies Record<string, KindDef>;

/** Which editor surface a file opens in. */
export type FileKind = keyof typeof KINDS;

/** Every kind, in registry order. */
export const KIND_IDS = Object.keys(KINDS) as FileKind[];

export function kindDef(kind: FileKind): KindDef {
  return KINDS[kind];
}

/** Kinds the user may switch off in `app.info`. */
export const TOGGLEABLE_KINDS: readonly FileKind[] = KIND_IDS.filter(
  (kind) => !(KINDS[kind] as KindDef).core,
);
