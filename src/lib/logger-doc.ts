import { extensionOf } from "@/lib/file-types";

/**
 * A `.logger` file records what the user does in the app into a `.log`
 * file it points at, by file id: one line per action, appended in the
 * background whether or not the `.logger` file is open (`logger-runtime.ts`).
 */
export type LoggerDoc = {
  /** File id of the `.log` file lines are appended to. */
  target: string | null;
  /** Off = paused; nothing is written. */
  enabled: boolean;
  /** Which kinds of action are written. */
  events: Record<LogCategory, boolean>;
  /**
   * `"all"`: actions on any file. `"picked"`: only actions on {@link files}
   * — a picked folder counts everything inside it. Workspace actions are
   * about no file, so `"picked"` leaves them out.
   */
  scope: LogScope;
  /** File and folder ids watched when `scope` is `"picked"`. */
  files: string[];
};

export type LogScope = "all" | "picked";

/** What a logged action is about. */
export type LogCategory = "files" | "tabs" | "edits" | "workspace";

export const LOG_CATEGORIES: ReadonlyArray<{
  id: LogCategory;
  label: string;
  hint: string;
}> = [
  {
    id: "files",
    label: "Files",
    hint: "Create, rename, move and delete files and folders",
  },
  { id: "tabs", label: "Tabs", hint: "Open and close files, split view" },
  {
    id: "edits",
    label: "Edits",
    hint: "A file was changed — at most once a minute per file",
  },
  {
    id: "workspace",
    label: "Workspace",
    hint: "Sidebar, quick open, import and export",
  },
];

export const EMPTY_LOGGER: LoggerDoc = {
  target: null,
  enabled: true,
  events: { files: true, tabs: true, edits: true, workspace: true },
  scope: "all",
  files: [],
};

export function serializeLogger(doc: LoggerDoc) {
  return `${JSON.stringify(doc, null, 2)}\n`;
}

/** Starter content for a new `.logger` file: on, no log file picked yet. */
export const BLANK_LOGGER = serializeLogger(EMPTY_LOGGER);

/** Reads a stored `.logger`; anything unreadable starts from the defaults. */
export function parseLogger(text: string): LoggerDoc {
  try {
    const raw = JSON.parse(text) as Record<string, unknown> | null;
    if (!raw || typeof raw !== "object") return structuredClone(EMPTY_LOGGER);
    const events = (raw.events ?? {}) as Record<string, unknown>;
    return {
      target: typeof raw.target === "string" ? raw.target : null,
      enabled: raw.enabled !== false,
      events: Object.fromEntries(
        LOG_CATEGORIES.map(({ id }) => [id, events[id] !== false]),
      ) as Record<LogCategory, boolean>,
      scope: raw.scope === "picked" ? "picked" : "all",
      files: Array.isArray(raw.files)
        ? [
            ...new Set(
              raw.files.filter((f): f is string => typeof f === "string"),
            ),
          ]
        : [],
    };
  } catch {
    return structuredClone(EMPTY_LOGGER);
  }
}

/** Whether a file can be a `.logger` target: a `.log` file. */
export function isLogFileName(name: string) {
  return extensionOf(name) === "log";
}

const pad = (n: number, width = 2) => String(n).padStart(width, "0");

/** `2026-12-05 14:03:22 [files] Created docs/notes.md` — local time. */
export function formatLogLine(
  time: number,
  category: LogCategory,
  message: string,
) {
  const d = new Date(time);
  const stamp =
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ` +
    `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  return `${stamp} [${category}] ${message}`;
}
