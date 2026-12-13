import {
  IconArrowDown,
  IconCheck,
  IconCircleCheck,
  IconFolderOpen,
  IconSparkles,
} from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { BentoLogo } from "@/components/bento-logo";
import { Badge } from "@/components/ui/badge";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { cn } from "@/lib/cn";
import {
  APP_THEME,
  appThemeCssVars,
  type ColorTheme,
} from "@/lib/color-themes";
import { FileIcon } from "@/lib/file-icons";
import { KIND_LABEL, kindOf } from "@/lib/file-types";
import { glide, quick } from "@/lib/motion";

type PreviewTabId = "welcome" | "sql" | "kanban" | "mermaid" | "theme";

type PreviewFile = {
  id: PreviewTabId;
  name: string;
  folder: string;
};

const PREVIEW_FILES: readonly PreviewFile[] = [
  { id: "welcome", name: "Welcome.md", folder: "" },
  { id: "sql", name: "q4-metrics.sql", folder: "Data" },
  { id: "kanban", name: "roadmap.kanban", folder: "Plan" },
  { id: "mermaid", name: "architecture.mmd", folder: "Plan" },
  { id: "theme", name: "sage.theme", folder: "Design" },
];

type SamplePalette = {
  id: string;
  name: string;
  swatches: [string, string, string, string];
  theme: ColorTheme;
};

const SAMPLE_PALETTES: readonly SamplePalette[] = [
  {
    id: "sage",
    name: "Bento Sage",
    swatches: ["#eef3f1", "#e3ebe8", "#5c8374", "#183d3d"],
    theme: APP_THEME,
  },
  {
    id: "paper",
    name: "Warm Paper",
    swatches: ["#f7f4ee", "#ede7dc", "#b56a3b", "#4a2c18"],
    theme: {
      ...APP_THEME,
      bg: "#f7f4ee",
      bgPanel: "#fffdf9",
      bgSidebar: "#ede7dc",
      bgHover: "rgba(74,44,24,0.06)",
      bgSelected: "rgba(181,106,59,0.16)",
      border: "rgba(74,44,24,0.12)",
      borderMid: "rgba(74,44,24,0.22)",
      borderAccent: "rgba(181,106,59,0.5)",
      accent: "#4a2c18",
      accentDim: "#b56a3b",
      accentFaint: "rgba(181,106,59,0.12)",
      text: "#45372d",
      textBright: "#1f1610",
      textDim: "#78685c",
      editorBg: "#fffdf9",
      gutterBg: "#f7f4ee",
    },
  },
  {
    id: "slate",
    name: "Slate Blue",
    swatches: ["#eef2f7", "#e2e8f0", "#3b6e9c", "#17324d"],
    theme: {
      ...APP_THEME,
      bg: "#eef2f7",
      bgPanel: "#ffffff",
      bgSidebar: "#e2e8f0",
      bgHover: "rgba(23,50,77,0.06)",
      bgSelected: "rgba(59,110,156,0.16)",
      border: "rgba(23,50,77,0.12)",
      borderMid: "rgba(23,50,77,0.22)",
      borderAccent: "rgba(59,110,156,0.5)",
      accent: "#17324d",
      accentDim: "#3b6e9c",
      accentFaint: "rgba(59,110,156,0.12)",
      text: "#2c3d4f",
      textBright: "#0f172a",
      textDim: "#5b6d80",
      editorBg: "#ffffff",
      gutterBg: "#eef2f7",
    },
  },
  {
    id: "night",
    name: "Deep Spruce",
    swatches: ["#0b1718", "#112224", "#5c8374", "#93b1a6"],
    theme: {
      ...APP_THEME,
      isLight: false,
      bg: "#0b1718",
      bgPanel: "#132628",
      bgSidebar: "#0e1d1f",
      bgHover: "rgba(147,177,166,0.08)",
      bgSelected: "rgba(92,131,116,0.24)",
      border: "rgba(147,177,166,0.14)",
      borderMid: "rgba(147,177,166,0.24)",
      borderAccent: "rgba(147,177,166,0.5)",
      accent: "#93b1a6",
      accentDim: "#5c8374",
      accentFaint: "rgba(92,131,116,0.18)",
      text: "#cddcd6",
      textBright: "#f1f7f5",
      textDim: "#89a399",
      editorBg: "#132628",
      gutterBg: "#0b1718",
      success: "#5cc994",
    },
  },
];

const INITIAL_TASKS = [
  { id: "t1", label: "Notes, docs & spreadsheets in IndexedDB", done: true },
  { id: "t2", label: "Heavy editors lazy-load on first open", done: true },
  { id: "t3", label: "Try clicking another file in the explorer", done: false },
];

const SQL_ROWS = [
  { kind: "Markdown (.md)", engine: "MDXEditor + KaTeX", boot: "Autosave" },
  { kind: "SQLite (.sql)", engine: "sql.js (in-browser)", boot: "0.4 ms" },
  { kind: "PDF (.pdf)", engine: "EmbedPDF + pdf-lib", boot: "Lazy" },
  { kind: "Word & Excel", engine: "Extend DOCX / XLSX", boot: "Lazy" },
];

const KANBAN_COLS = [
  {
    title: "Backlog",
    cards: [
      { title: "Import workspace JSON", tag: "Portable" },
      { title: "Rebind shortcuts in app.keymap", tag: "Power" },
    ],
  },
  {
    title: "In Progress",
    cards: [
      { title: "Link notes with [[wikilinks]]", tag: "Sync" },
      { title: "Query CSV tables via SQLite", tag: "Data" },
    ],
  },
  {
    title: "Done",
    cards: [
      { title: "Local-first IndexedDB storage", tag: "Private" },
      { title: "30-day Trash & Version History", tag: "Safety" },
    ],
  },
];

/**
 * Interactive mini-Bento workbench inside the hero. Mirrors Bento's actual
 * app-shell geometry (rounded explorer + main panel + tab bar + status bar)
 * and lets visitors click tabs, toggle markdown tasks, follow a wikilink,
 * and live-preview `.theme` palettes scoped to the desk frame.
 */
export function WelcomeDeskPreview() {
  const [activeId, setActiveId] = React.useState<PreviewTabId>("welcome");
  const [tasks, setTasks] = React.useState(INITIAL_TASKS);
  const [paletteId, setPaletteId] = React.useState<string>("sage");

  const activeFile =
    PREVIEW_FILES.find((file) => file.id === activeId) ?? PREVIEW_FILES[0];
  const activePalette =
    SAMPLE_PALETTES.find((item) => item.id === paletteId) ?? SAMPLE_PALETTES[0];

  const deskStyle = React.useMemo(
    () =>
      paletteId === "sage"
        ? undefined
        : (appThemeCssVars(activePalette.theme) as React.CSSProperties),
    [paletteId, activePalette],
  );

  const toggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((task) =>
        task.id === id ? { ...task, done: !task.done } : task,
      ),
    );
  };

  return (
    <div
      className="welcome-desk"
      style={deskStyle}
      data-testid="welcome-desk-preview"
    >
      <div className="welcome-desk__body">
        <aside className="welcome-desk__sidebar" aria-label="Sample explorer">
          <div className="welcome-desk__sidebar-head">
            <span className="welcome-desk__sidebar-brand">
              <BentoLogo className="welcome-desk__sidebar-logo" />
              <span className="welcome-desk__sidebar-title">Workspace</span>
            </span>
            <Badge variant="secondary" className="welcome-desk__sidebar-badge">
              local
            </Badge>
          </div>
          <nav className="welcome-desk__tree" aria-label="Sample files">
            {PREVIEW_FILES.filter((file) => !file.folder).map((file) => (
              <button
                key={file.id}
                type="button"
                onClick={() => setActiveId(file.id)}
                className={cn(
                  "welcome-desk__tree-item",
                  activeId === file.id && "welcome-desk__tree-item--active",
                )}
              >
                <FileIcon
                  name={file.name}
                  unsized
                  className="welcome-desk__tree-icon"
                />
                <span className="welcome-desk__tree-name">{file.name}</span>
              </button>
            ))}

            {(["Data", "Plan", "Design"] as const).map((folder) => (
              <React.Fragment key={folder}>
                <div className="welcome-desk__folder">
                  <IconFolderOpen
                    aria-hidden
                    className="welcome-desk__folder-icon"
                  />
                  <span>{folder}</span>
                </div>
                {PREVIEW_FILES.filter((file) => file.folder === folder).map(
                  (file) => (
                    <button
                      key={file.id}
                      type="button"
                      onClick={() => setActiveId(file.id)}
                      className={cn(
                        "welcome-desk__tree-item welcome-desk__tree-item--nested",
                        activeId === file.id &&
                          "welcome-desk__tree-item--active",
                      )}
                    >
                      <FileIcon
                        name={file.name}
                        unsized
                        className="welcome-desk__tree-icon"
                      />
                      <span className="welcome-desk__tree-name">
                        {file.name}
                      </span>
                    </button>
                  ),
                )}
              </React.Fragment>
            ))}
          </nav>
        </aside>

        <div className="welcome-desk__main">
          <div
            className="welcome-desk__tabs"
            role="tablist"
            aria-label="Open editor previews"
          >
            {PREVIEW_FILES.map((file) => {
              const selected = activeId === file.id;
              return (
                <button
                  key={file.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveId(file.id)}
                  className={cn(
                    "welcome-desk__tab",
                    selected && "welcome-desk__tab--active",
                  )}
                >
                  {selected ? (
                    <m.span
                      layoutId="welcome-desk-tab-pill"
                      transition={glide}
                      className="welcome-desk__tab-pill"
                    />
                  ) : null}
                  <FileIcon
                    name={file.name}
                    unsized
                    className="welcome-desk__tab-icon"
                  />
                  <span className="welcome-desk__tab-label">{file.name}</span>
                </button>
              );
            })}
          </div>

          <div className="welcome-desk__pane" role="tabpanel">
            <AnimatePresence mode="wait" initial={false}>
              <m.div
                key={activeId}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0, transition: quick }}
                exit={{ opacity: 0, y: -4, transition: quick }}
                className="h-full"
              >
                {activeId === "welcome" ? (
                  <div className="welcome-desk__doc">
                    <h2 className="welcome-desk__doc-h1">Welcome to Bento</h2>
                    <p className="welcome-desk__doc-p">
                      Everything you create stays in this browser&apos;s
                      IndexedDB automatically. Type{" "}
                      <Kbd className="text-[11px]">[[</Kbd> in any note to link
                      another file — for example{" "}
                      <button
                        type="button"
                        className="welcome-desk__wikilink"
                        onClick={() => setActiveId("sql")}
                      >
                        [[q4-metrics.sql]]
                      </button>
                      .
                    </p>
                    <div className="welcome-desk__checklist">
                      {tasks.map((task) => (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => toggleTask(task.id)}
                          className="welcome-desk__check-row"
                        >
                          <span
                            className={cn(
                              "welcome-desk__check-box",
                              task.done && "welcome-desk__check-box--checked",
                            )}
                          >
                            {task.done ? <IconCheck size={12} /> : null}
                          </span>
                          <span
                            className={cn(
                              "welcome-desk__check-text",
                              task.done && "welcome-desk__check-text--checked",
                            )}
                          >
                            {task.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {activeId === "sql" ? (
                  <div className="welcome-desk__sql">
                    <div className="welcome-desk__sql-editor">
                      <span className="welcome-desk__sql-kw">SELECT</span> kind,
                      engine, boot{" "}
                      <span className="welcome-desk__sql-kw">FROM</span>{" "}
                      editors{" "}
                      <span className="welcome-desk__sql-kw">ORDER BY</span>{" "}
                      boot;
                    </div>
                    <div className="welcome-desk__sql-bar">
                      <span className="welcome-desk__sql-meta">
                        4 rows · executed in browser SQLite
                      </span>
                      <Badge>0.4 ms</Badge>
                    </div>
                    <div className="welcome-desk__sql-table">
                      <table className="welcome-desk__sql-grid">
                        <thead>
                          <tr>
                            <th className="welcome-desk__sql-th">Format</th>
                            <th className="welcome-desk__sql-th">Engine</th>
                            <th className="welcome-desk__sql-th">Mode</th>
                          </tr>
                        </thead>
                        <tbody>
                          {SQL_ROWS.map((row) => (
                            <tr key={row.kind}>
                              <td className="welcome-desk__sql-td">
                                {row.kind}
                              </td>
                              <td className="welcome-desk__sql-td">
                                {row.engine}
                              </td>
                              <td className="welcome-desk__sql-td welcome-desk__sql-td--mono">
                                {row.boot}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : null}

                {activeId === "kanban" ? (
                  <div className="welcome-desk__kanban">
                    {KANBAN_COLS.map((col) => (
                      <div key={col.title} className="welcome-desk__kanban-col">
                        <div className="welcome-desk__kanban-head">
                          <span className="welcome-desk__kanban-title">
                            {col.title}
                          </span>
                          <span className="welcome-desk__kanban-count">
                            {col.cards.length}
                          </span>
                        </div>
                        {col.cards.map((card) => (
                          <div
                            key={card.title}
                            className="welcome-desk__kanban-card"
                          >
                            <span className="welcome-desk__kanban-card-title">
                              {card.title}
                            </span>
                            <Badge variant="outline">{card.tag}</Badge>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                ) : null}

                {activeId === "mermaid" ? (
                  <div className="welcome-desk__mermaid">
                    <pre className="welcome-desk__mermaid-code">
                      {`flowchart TD\n  Tab["Browser Tab"] --> Lazy["Lazy Editor"]\n  Lazy --> Store["IndexedDB (Local)"]\n  Store --> Backup["bento-backup.json"]`}
                    </pre>
                    <div className="welcome-desk__mermaid-preview">
                      <div className="welcome-desk__mermaid-node">
                        Browser Tab
                      </div>
                      <IconArrowDown
                        aria-hidden
                        className="welcome-desk__mermaid-arrow"
                      />
                      <div className="welcome-desk__mermaid-node welcome-desk__mermaid-node--accent">
                        Lazy Editor Chunk
                      </div>
                      <IconArrowDown
                        aria-hidden
                        className="welcome-desk__mermaid-arrow"
                      />
                      <div className="welcome-desk__mermaid-node">
                        IndexedDB · Offline Ready
                      </div>
                    </div>
                  </div>
                ) : null}

                {activeId === "theme" ? (
                  <div className="welcome-desk__theme">
                    <div className="welcome-desk__theme-grid">
                      {SAMPLE_PALETTES.map((palette) => {
                        const selected = palette.id === paletteId;
                        return (
                          <button
                            key={palette.id}
                            type="button"
                            onClick={() => setPaletteId(palette.id)}
                            className={cn(
                              "welcome-desk__swatch-card",
                              selected && "welcome-desk__swatch-card--active",
                            )}
                          >
                            <div className="welcome-desk__swatch-bar">
                              {palette.swatches.map((hex) => (
                                <span
                                  key={hex}
                                  className="welcome-desk__swatch-chip"
                                  style={{ backgroundColor: hex }}
                                />
                              ))}
                            </div>
                            <span className="welcome-desk__swatch-name">
                              {palette.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <div className="welcome-desk__theme-note">
                      <span className="inline-flex items-center gap-1.5">
                        <IconSparkles size={14} aria-hidden />
                        Click a palette to live-theme this workspace preview.
                      </span>
                      <Badge variant="secondary">{activePalette.name}</Badge>
                    </div>
                  </div>
                ) : null}
              </m.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      <div className="welcome-desk__status">
        <div className="welcome-desk__status-group">
          <span className="welcome-desk__status-item">
            <FileIcon name={activeFile.name} />
            {KIND_LABEL[kindOf(activeFile.name)]}
          </span>
          <span className="welcome-desk__status-item">
            /{activeFile.folder || "root"}
          </span>
          <span className="welcome-desk__status-item">
            <IconCircleCheck
              aria-hidden
              className="welcome-desk__status-icon"
            />
            Saved locally
          </span>
        </div>
        <span className="welcome-desk__status-hint">
          Quick open
          <KbdGroup>
            <Kbd>⌘</Kbd>
            <Kbd>P</Kbd>
          </KbdGroup>
        </span>
      </div>
    </div>
  );
}
