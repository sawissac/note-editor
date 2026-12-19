import { IconSearch } from "@tabler/icons-react";
import { m } from "motion/react";
import * as React from "react";

import { cn } from "@/lib/cn";
import { FileIcon } from "@/lib/file-icons";
import { APP_FILES, type FileKind } from "@/lib/file-types";
import { KIND_LIBRARIES } from "@/lib/kind-libraries";
import { KIND_IDS, KINDS } from "@/lib/kind-registry";
import { glide } from "@/lib/motion";

type FormatCategory = "all" | "write" | "data" | "visual" | "plan" | "app";

const CATEGORIES: ReadonlyArray<{ id: FormatCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "write", label: "Write & docs" },
  { id: "data", label: "Data & code" },
  { id: "visual", label: "Visual & media" },
  { id: "plan", label: "Plan & AI" },
  { id: "app", label: "App views" },
];

const KIND_CATEGORY: Record<FileKind, Exclude<FormatCategory, "all">> = {
  markdown: "write",
  docx: "write",
  pdf: "write",
  chunkpdf: "write",
  pptx: "write",
  text: "write",
  xlsx: "data",
  csv: "data",
  sql: "data",
  json: "data",
  yaml: "data",
  toml: "data",
  schema: "data",
  tsp: "data",
  regex: "data",
  diff: "data",
  env: "data",
  link: "data",
  logger: "data",
  canvas: "visual",
  moodboard: "visual",
  chart: "visual",
  mermaid: "visual",
  math: "visual",
  image: "visual",
  audio: "visual",
  color: "visual",
  theme: "visual",
  qr: "visual",
  kanban: "plan",
  calendar: "plan",
  timer: "plan",
  bookmark: "plan",
  random: "plan",
  chat: "plan",
  prompt: "plan",
  apikeys: "plan",
  appinfo: "app",
  appstate: "app",
  keymap: "app",
};

const APP_FILE_NAME: Partial<Record<FileKind, string>> = {
  appinfo: APP_FILES.info,
  appstate: APP_FILES.state,
  keymap: APP_FILES.keymap,
};

/** Library chips shown per card. */
const MAX_LIBS = 3;

function iconNameForKind(kind: FileKind): string {
  const appName = APP_FILE_NAME[kind];
  if (appName) return appName;
  const firstExt = KINDS[kind].exts[0];
  return firstExt ? `file.${firstExt}` : "file.txt";
}

function badgesForKind(kind: FileKind): string[] {
  const appName = APP_FILE_NAME[kind];
  if (appName) return [appName];
  return KINDS[kind].exts.map((ext) => `.${ext}`);
}

/**
 * `text` with every case-insensitive occurrence of `query` (already
 * lower-cased) wrapped in a `<mark>` whose fill overhangs the letters.
 */
function Highlight({ text, query }: { text: string; query: string }) {
  if (!query) return text;
  const lower = text.toLowerCase();
  // Lower-casing can change the length of some scripts; skip rather than
  // mark the wrong letters.
  if (lower.length !== text.length) return text;
  const parts: React.ReactNode[] = [];
  let from = 0;
  let at = lower.indexOf(query);
  while (at !== -1) {
    if (at > from) parts.push(text.slice(from, at));
    parts.push(
      <mark key={at} className="welcome-formats__mark">
        {text.slice(at, at + query.length)}
      </mark>,
    );
    from = at + query.length;
    at = lower.indexOf(query, from);
  }
  if (!parts.length) return text;
  if (from < text.length) parts.push(text.slice(from));
  return parts;
}

/**
 * Interactive catalogue of every editor surface in Bento, generated directly
 * from `KINDS` and `KIND_LIBRARIES` so icons, extensions and summaries match
 * the app itself. Category buttons (toggle buttons, `aria-pressed`) and the
 * search field filter the grid; matches are highlighted in place and the
 * result count is announced to screen readers.
 *
 * Test ids: `welcome-formats-category-trigger-<category>`,
 * `welcome-formats-search` (input), `welcome-formats-grid` (list),
 * `welcome-formats-item-<kind>`, `welcome-formats-empty-message`.
 *
 * CSS: `welcome-formats` block in `src/styles/welcome-page.css`.
 */
export function WelcomeFormats() {
  const [category, setCategory] = React.useState<FormatCategory>("all");
  const [query, setQuery] = React.useState("");
  const needle = query.trim().toLowerCase();

  const counts = React.useMemo(() => {
    const map: Record<FormatCategory, number> = {
      all: KIND_IDS.length,
      write: 0,
      data: 0,
      visual: 0,
      plan: 0,
      app: 0,
    };
    for (const kind of KIND_IDS) {
      map[KIND_CATEGORY[kind]] += 1;
    }
    return map;
  }, []);

  const filtered = React.useMemo(() => {
    return KIND_IDS.filter((kind) => {
      if (category !== "all" && KIND_CATEGORY[kind] !== category) return false;
      if (!needle) return true;
      const def = KINDS[kind];
      const libs = KIND_LIBRARIES[kind];
      const haystack = [
        def.label,
        def.summary,
        ...badgesForKind(kind),
        ...libs.map((lib) => lib.name),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [category, needle]);

  return (
    <section
      id="formats"
      className="welcome-formats"
      aria-labelledby="welcome-formats-heading"
    >
      <div className="welcome-page__section">
        <div className="welcome-page__section-head">
          <span className="welcome-page__eyebrow">
            {KIND_IDS.length} built-in file kinds
          </span>
          <h2 id="welcome-formats-heading" className="welcome-page__heading">
            Every file opens in its own editor
          </h2>
          <p className="welcome-page__lead">
            Notes, spreadsheets, PDFs, whiteboards, SQL queries and AI chats,
            side by side. Each editor loads only when you open a file of that
            kind.
          </p>
        </div>

        <div className="welcome-formats__controls">
          <div
            className="welcome-formats__filters"
            role="group"
            aria-label="Filter file kinds by category"
          >
            {CATEGORIES.map((item) => {
              const active = category === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setCategory(item.id)}
                  className={cn(
                    "welcome-formats__filter",
                    active && "welcome-formats__filter--active",
                  )}
                  data-testid={`welcome-formats-category-trigger-${item.id}`}
                >
                  {active ? (
                    <m.span
                      layoutId="welcome-formats-filter-pill"
                      transition={glide}
                      className="welcome-formats__filter-pill"
                    />
                  ) : null}
                  <span className="welcome-formats__filter-label">
                    {item.label}
                  </span>
                  <span className="welcome-formats__filter-count">
                    {counts[item.id]}
                  </span>
                </button>
              );
            })}
          </div>

          <label className="welcome-formats__search">
            <IconSearch aria-hidden className="welcome-formats__search-icon" />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter (e.g. .pdf, sql)…"
              aria-label="Filter file kinds"
              className="welcome-formats__search-input"
              data-testid="welcome-formats-search"
            />
          </label>
        </div>

        <p className="welcome-formats__status" aria-live="polite">
          {filtered.length} of {KIND_IDS.length} file kinds shown
        </p>

        {filtered.length ? (
          <ul
            className="welcome-formats__grid"
            data-testid="welcome-formats-grid"
          >
            {filtered.map((kind) => {
              const def = KINDS[kind];
              const libs = KIND_LIBRARIES[kind];
              const badges = badgesForKind(kind);
              return (
                <li
                  key={kind}
                  className="welcome-formats__card"
                  data-testid={`welcome-formats-item-${kind}`}
                >
                  <div className="welcome-formats__card-top">
                    <span className="welcome-formats__icon-tile">
                      <FileIcon
                        name={iconNameForKind(kind)}
                        unsized
                        plain
                        className="welcome-formats__glyph"
                      />
                    </span>
                    <div className="welcome-formats__card-head">
                      <h3 className="welcome-formats__name">
                        <Highlight text={def.label} query={needle} />
                      </h3>
                      <div className="welcome-formats__exts">
                        {badges.map((badge) => (
                          <span key={badge} className="welcome-formats__ext">
                            <Highlight text={badge} query={needle} />
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <p className="welcome-formats__summary">
                    <Highlight text={def.summary} query={needle} />
                  </p>
                  {libs.length ? (
                    <div className="welcome-formats__libs">
                      {libs.slice(0, MAX_LIBS).map((lib) => (
                        <span key={lib.pkg} className="welcome-formats__lib">
                          <Highlight text={lib.name} query={needle} />
                        </span>
                      ))}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p
            className="welcome-formats__empty"
            data-testid="welcome-formats-empty-message"
          >
            No file kinds match “{query.trim()}”.
          </p>
        )}
      </div>
    </section>
  );
}
