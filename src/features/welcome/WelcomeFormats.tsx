import { IconSearch } from "@tabler/icons-react";
import { m } from "motion/react";
import * as React from "react";

import { FileIcon } from "@/lib/file-icons";
import { APP_FILES, type FileKind } from "@/lib/file-types";
import { KIND_LIBRARIES } from "@/lib/kind-libraries";
import { KIND_IDS, KINDS } from "@/lib/kind-registry";
import { cn } from "@/lib/cn";
import { glide } from "@/lib/motion";

type FormatCategory = "all" | "write" | "data" | "visual" | "plan" | "app";

const CATEGORIES: ReadonlyArray<{ id: FormatCategory; label: string }> = [
  { id: "all", label: "All" },
  { id: "write", label: "Write & Docs" },
  { id: "data", label: "Data & Code" },
  { id: "visual", label: "Visual & Media" },
  { id: "plan", label: "Plan & AI" },
  { id: "app", label: "App Views" },
];

const KIND_CATEGORY: Record<FileKind, Exclude<FormatCategory, "all">> = {
  markdown: "write",
  docx: "write",
  pdf: "write",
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
 * Interactive catalogue of every editor surface in Bento, generated directly
 * from `KINDS` and `KIND_LIBRARIES` so icons, extensions and summaries match
 * the app itself.
 */
export function WelcomeFormats() {
  const [category, setCategory] = React.useState<FormatCategory>("all");
  const [query, setQuery] = React.useState("");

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
    const q = query.trim().toLowerCase();
    return KIND_IDS.filter((kind) => {
      if (category !== "all" && KIND_CATEGORY[kind] !== category) return false;
      if (!q) return true;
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
      return haystack.includes(q);
    });
  }, [category, query]);

  return (
    <section
      id="formats"
      className="welcome-formats"
      aria-labelledby="welcome-formats-heading"
    >
      <div className="welcome-page__section">
        <div className="welcome-page__section-head">
          <span className="welcome-page__eyebrow">
            {KIND_IDS.length} Built-in File Surfaces
          </span>
          <h2 id="welcome-formats-heading" className="welcome-page__heading">
            Every file opens in its own editor
          </h2>
          <p className="welcome-page__lead">
            Create notes, spreadsheets, PDFs, whiteboards, SQL queries, or AI
            chats side by side. Each editor loads lazily only when you open a
            file of that kind.
          </p>
        </div>

        <div className="welcome-formats__controls">
          <div
            className="welcome-formats__tabs"
            role="tablist"
            aria-label="Filter file formats by category"
          >
            {CATEGORIES.map((item) => {
              const active = category === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCategory(item.id)}
                  className={cn(
                    "welcome-formats__tab",
                    active && "welcome-formats__tab--active",
                  )}
                >
                  {active ? (
                    <m.span
                      layoutId="welcome-formats-tab-pill"
                      transition={glide}
                      className="welcome-formats__tab-pill"
                    />
                  ) : null}
                  <span className="welcome-formats__tab-label">
                    {item.label}
                  </span>
                  <span className="welcome-formats__tab-count">
                    {counts[item.id]}
                  </span>
                </button>
              );
            })}
          </div>

          <label className="welcome-formats__search">
            <IconSearch
              aria-hidden
              className="welcome-formats__search-icon"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter formats (e.g. .pdf, sql)…"
              aria-label="Filter file formats"
              className="welcome-formats__search-input"
              data-testid="welcome-formats-search"
            />
          </label>
        </div>

        {filtered.length ? (
          <div
            className="welcome-formats__grid"
            data-testid="welcome-formats-grid"
          >
            {filtered.map((kind) => {
              const def = KINDS[kind];
              const libs = KIND_LIBRARIES[kind];
              const badges = badgesForKind(kind);
              return (
                <article key={kind} className="welcome-formats__card">
                  <div className="welcome-formats__card-top">
                    <span className="welcome-formats__icon-tile">
                      <FileIcon
                        name={iconNameForKind(kind)}
                        unsized
                        className="welcome-formats__glyph"
                      />
                    </span>
                    <div className="welcome-formats__card-head">
                      <div className="welcome-formats__title-row">
                        <h3 className="welcome-formats__name">{def.label}</h3>
                      </div>
                      <div className="welcome-formats__exts">
                        {badges.map((badge) => (
                          <span key={badge} className="welcome-formats__ext">
                            {badge}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <p className="welcome-formats__summary">{def.summary}</p>
                  {libs.length ? (
                    <div className="welcome-formats__libs">
                      {libs.slice(0, 3).map((lib) => (
                        <span key={lib.pkg} className="welcome-formats__lib">
                          {lib.name}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        ) : (
          <div className="welcome-formats__empty">
            No file formats match &ldquo;{query.trim()}&rdquo;.
          </div>
        )}
      </div>
    </section>
  );
}
