import {
  IconCode,
  IconEdit,
  IconEye,
  IconFlask,
  IconFolderOpen,
  IconTable,
} from "@tabler/icons-react";
import { m } from "motion/react";
import * as React from "react";
import { Provider } from "react-redux";

import { BentoLogo } from "@/components/bento-logo";
import { ScrollRow } from "@/components/scroll-row";
import { Badge } from "@/components/ui/badge";
import { ButtonGroup } from "@/components/ui/button-group";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { Kbd, KbdGroup } from "@/components/ui/kbd";
import { FileBarSlotProvider } from "@/features/editors/file-bar-slot";
import { PaneBarButton } from "@/features/editors/pane-bar-button";
import type { PaneProps } from "@/features/editors/pane-context";
import { renderPane } from "@/features/editors/pane-registry";
import { PaneSkeleton } from "@/features/editors/PaneSkeleton";
import { useFileContent } from "@/features/editors/use-file-content";
import { cn } from "@/lib/cn";
import { APP_THEME } from "@/lib/color-themes";
import { FileIcon } from "@/lib/file-icons";
import { KIND_LABEL, kindOf } from "@/lib/file-types";
import { serializeKanban } from "@/lib/kanban";
import { kindDef } from "@/lib/kind-registry";
import { glide, quick } from "@/lib/motion";
import { isStorageInMemory, storage } from "@/lib/storage";
import { serializeTheme } from "@/lib/theme-doc";
import { useActiveTheme } from "@/lib/use-active-theme";
import { createMemoryStore, useAppDispatch, useAppSelector } from "@/store";
import { openFile } from "@/store/actions";
import { type FsNode, initialFsState } from "@/store/fs-slice";
import { getPath } from "@/store/selectors";
import {
  initialTabsState,
  tabsActions,
  type TabMode,
} from "@/store/tabs-slice";

/* ---- sample workspace --------------------------------------------------- */

const FOLDERS = [
  { id: "folder-data", name: "Data" },
  { id: "folder-plan", name: "Plan" },
  { id: "folder-design", name: "Design" },
] as const;

type FolderId = (typeof FOLDERS)[number]["id"];

type DeskFile = {
  id: string;
  /** Short on purpose: on a phone the open tab's name must fit unwrapped. */
  name: string;
  folder: FolderId | null;
  content: string;
};

const WELCOME_MD = `# Welcome to Bento

Everything you write stays in this browser’s IndexedDB. Type \`[[\` to link another file, like [metrics.sql](/Data/metrics.sql) (⌘/Ctrl-click to open it).

> The palest ink is better than the best memory. — Chinese proverb

* [x] Notes and sheets saved locally
* [x] Editors load when opened
* [ ] Open another file
`;

const METRICS_SQL = `-- Revenue by region, read straight from Data/sales.csv.
-- Press Run (or Cmd/Ctrl+Enter): it runs in an in-memory SQLite database.
-- @csv Data/sales.csv
CREATE TABLE sales (region TEXT, month TEXT, revenue INTEGER);

SELECT region, SUM(revenue) AS total
FROM sales
GROUP BY region
ORDER BY total DESC;
`;

const SALES_CSV = `region,month,revenue
North,2026-01,23100
North,2026-02,25100
West,2026-01,20450
West,2026-02,21500
South,2026-01,14800
South,2026-02,15300
East,2026-01,13900
East,2026-02,13500
`;

const PLAN_KANBAN = serializeKanban({
  version: 1,
  columns: [
    {
      id: "backlog",
      title: "Backlog",
      cards: [
        { id: "c1", title: "Import workspace JSON", notes: "Portable" },
        { id: "c2", title: "Rebind shortcuts in app.keymap", notes: "Power" },
      ],
    },
    {
      id: "doing",
      title: "In progress",
      cards: [
        { id: "c3", title: "Link notes to each other", notes: "Linking" },
        { id: "c4", title: "Query CSV tables with SQL", notes: "Data" },
      ],
    },
    {
      id: "done",
      title: "Done",
      done: true,
      cards: [
        { id: "c5", title: "Local-first IndexedDB storage", notes: "Private" },
        {
          id: "c6",
          title: "30-day Trash and Version History",
          notes: "Safety",
        },
      ],
    },
  ],
});

const STACK_MMD = `flowchart TD
  Tab["Browser tab"] --> Lazy["Lazy editor"]
  Lazy --> Store["IndexedDB"]
  Store --> Backup["bento-backup.json"]
`;

const SAGE_THEME = serializeTheme({
  version: 1,
  name: "Sage",
  theme: { ...APP_THEME },
  palette: ["#040d12", "#183d3d", "#5c8374", "#93b1a6"],
  paletteFrom: null,
});

const FILES: readonly DeskFile[] = [
  { id: "welcome", name: "Welcome.md", folder: null, content: WELCOME_MD },
  {
    id: "sql",
    name: "metrics.sql",
    folder: "folder-data",
    content: METRICS_SQL,
  },
  {
    id: "csv",
    name: "sales.csv",
    folder: "folder-data",
    content: SALES_CSV,
  },
  {
    id: "kanban",
    name: "plan.kanban",
    folder: "folder-plan",
    content: PLAN_KANBAN,
  },
  {
    id: "mermaid",
    name: "stack.mmd",
    folder: "folder-plan",
    content: STACK_MMD,
  },
  {
    id: "theme",
    name: "sage.theme",
    folder: "folder-design",
    content: SAGE_THEME,
  },
];

const FIRST_ID = FILES[0].id;

/** Tabs open at first; `sales.csv` opens from the tree. */
const OPEN_AT_START = ["welcome", "sql", "kanban", "mermaid", "theme"];

/**
 * The sample workspace in a store of its own, its files in memory storage.
 * Throws unless storage was switched to memory first (main.tsx does it for
 * /welcome): the editors save through `storage`, and their saves must never
 * reach the visitor's real workspace.
 */
function createDeskStore() {
  if (!isStorageInMemory()) {
    throw new Error(
      "WelcomeDeskPreview needs keepStorageInMemory() before it renders.",
    );
  }
  const now = Date.now();
  const node = (
    id: string,
    name: string,
    type: FsNode["type"],
    parentId: string | null,
    order: number,
  ): FsNode => ({
    id,
    name,
    type,
    parentId,
    createdAt: now,
    updatedAt: now,
    order,
  });
  const nodes: Record<string, FsNode> = {};
  FOLDERS.forEach((folder, i) => {
    nodes[folder.id] = node(folder.id, folder.name, "folder", null, i + 1);
  });
  FILES.forEach((file, i) => {
    nodes[file.id] = node(file.id, file.name, "file", file.folder, i);
    void storage.setContent(file.id, file.content);
  });
  return createMemoryStore({
    fs: {
      ...initialFsState,
      nodes,
      expanded: Object.fromEntries(FOLDERS.map((f) => [f.id, true])),
      selectedId: FIRST_ID,
      selectedIds: [FIRST_ID],
      anchorId: FIRST_ID,
    },
    tabs: {
      ...initialTabsState,
      openIds: OPEN_AT_START,
      activeId: FIRST_ID,
      // Source and diagram side by side, rather than the diagram alone.
      modes: { mermaid: "edit" },
    },
  });
}

/* ---- the desk ----------------------------------------------------------- */

/**
 * Live mini-Bento inside the hero: the app's real editors — the Markdown
 * editor, the SQL scratchpad (Monaco + SQLite), the Kanban board, the
 * Mermaid editor, the CSV table and the `.theme` editor — running on a
 * sample workspace, framed by an explorer, a tab strip and a status bar in
 * the app shell's geometry.
 *
 * Everything is a sandbox: the files live in a store of their own and in
 * memory storage, so edits, runs and an applied theme last until reload and
 * never touch the visitor's workspace. Each editor's chunk loads the first
 * time its tab opens. Tabs follow the WAI-ARIA tabs pattern (←/→/Home/End
 * once a tab has focus); a workspace link in Welcome.md opens its file.
 *
 * Phones get icon-only inactive tabs, so the tab strip never scrolls
 * sideways; the explorer is hidden below `md`.
 *
 * Test ids: `welcome-desk-preview` (root),
 * `welcome-desk-preview-tree-item-<file>`,
 * `welcome-desk-preview-tab-list`, `welcome-desk-preview-tab-trigger-<file>`,
 * `welcome-desk-preview-pane-content`, `welcome-desk-preview-toolbar` (the
 * editor's own controls, via ScrollRow),
 * `welcome-desk-preview-mode-<edit|view>-button`,
 * `welcome-desk-preview-editor-error-message` (file unreadable),
 * `welcome-desk-preview-editor-error-fallback` and
 * `welcome-desk-preview-editor-retry-button` (editor crashed). Inside, each
 * editor keeps its own ids (`sql-pane-run-button`, …).
 *
 * CSS: `welcome-desk` block in `src/styles/welcome-page.css`.
 */
export function WelcomeDeskPreview() {
  const [store] = React.useState(createDeskStore);
  return (
    <Provider store={store}>
      <Desk />
    </Provider>
  );
}

function Desk() {
  const uid = React.useId();
  const dispatch = useAppDispatch();
  const activeId = useAppSelector((s) => s.tabs.activeId) ?? FIRST_ID;
  const openIds = useAppSelector((s) => s.tabs.openIds);
  const nodes = useAppSelector((s) => s.fs.nodes);
  const saveState = useAppSelector((s) => s.ui.saveState[activeId]);
  const tabRefs = React.useRef(new Map<string, HTMLButtonElement>());

  const activeName = nodes[activeId]?.name ?? "";
  const activeFolder = nodes[activeId]?.parentId;
  const tabId = (id: string) => `${uid}-tab-${id}`;
  const panelId = `${uid}-panel`;
  const open = (id: string) => dispatch(openFile(id));

  /** WAI-ARIA tabs: arrows / Home / End move focus and selection together. */
  const onTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const count = openIds.length;
    const index = openIds.indexOf(activeId);
    let next: number;
    switch (event.key) {
      case "ArrowRight":
        next = (index + 1) % count;
        break;
      case "ArrowLeft":
        next = (index - 1 + count) % count;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = count - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    const id = openIds[next];
    dispatch(tabsActions.activated(id));
    tabRefs.current.get(id)?.focus();
  };

  const treeItem = (file: DeskFile) => (
    <button
      key={file.id}
      type="button"
      onClick={() => open(file.id)}
      aria-current={activeId === file.id ? "true" : undefined}
      className={cn(
        "welcome-desk__tree-item",
        file.folder && "welcome-desk__tree-item--nested",
        activeId === file.id && "welcome-desk__tree-item--active",
      )}
      data-testid={`welcome-desk-preview-tree-item-${file.id}`}
    >
      <FileIcon
        name={file.name}
        unsized
        plain
        className="welcome-desk__tree-icon"
      />
      <span className="welcome-desk__tree-name">{file.name}</span>
    </button>
  );

  return (
    <div className="welcome-desk" data-testid="welcome-desk-preview">
      <div className="welcome-desk__body">
        <aside className="welcome-desk__sidebar" aria-label="Sample explorer">
          <div className="welcome-desk__sidebar-head">
            <span className="welcome-desk__sidebar-brand">
              <BentoLogo className="welcome-desk__sidebar-logo" />
              <span className="welcome-desk__sidebar-title">Workspace</span>
            </span>
            <Badge variant="secondary">sandbox</Badge>
          </div>
          <nav className="welcome-desk__tree" aria-label="Sample files">
            {FILES.filter((file) => !file.folder).map(treeItem)}
            {FOLDERS.map((folder) => (
              <React.Fragment key={folder.id}>
                <div className="welcome-desk__folder">
                  <IconFolderOpen
                    aria-hidden
                    className="welcome-desk__folder-icon"
                  />
                  <span>{folder.name}</span>
                </div>
                {FILES.filter((file) => file.folder === folder.id).map(
                  treeItem,
                )}
              </React.Fragment>
            ))}
          </nav>
        </aside>

        <div className="welcome-desk__main">
          <div
            className="welcome-desk__tabs"
            role="tablist"
            aria-label="Open files"
            data-testid="welcome-desk-preview-tab-list"
          >
            {openIds.map((id) => {
              const name = nodes[id]?.name ?? "";
              const selected = activeId === id;
              return (
                <button
                  key={id}
                  ref={(el) => {
                    if (el) tabRefs.current.set(id, el);
                    else tabRefs.current.delete(id);
                  }}
                  id={tabId(id)}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={panelId}
                  aria-label={name}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => dispatch(tabsActions.activated(id))}
                  onKeyDown={onTabKeyDown}
                  className={cn(
                    "welcome-desk__tab",
                    selected && "welcome-desk__tab--active",
                  )}
                  data-testid={`welcome-desk-preview-tab-trigger-${id}`}
                >
                  {selected ? (
                    <m.span
                      layoutId="welcome-desk-tab-pill"
                      transition={glide}
                      className="welcome-desk__tab-pill"
                    />
                  ) : null}
                  <FileIcon
                    name={name}
                    unsized
                    plain
                    className="welcome-desk__tab-icon"
                  />
                  <span
                    className={cn(
                      "welcome-desk__tab-label",
                      selected && "welcome-desk__tab-label--active",
                    )}
                  >
                    {name}
                  </span>
                </button>
              );
            })}
          </div>

          <div
            id={panelId}
            className="welcome-desk__pane"
            role="tabpanel"
            aria-labelledby={tabId(activeId)}
            data-testid="welcome-desk-preview-pane-content"
          >
            <DeskEditor key={activeId} id={activeId} />
          </div>
        </div>
      </div>

      <div className="welcome-desk__status">
        <div className="welcome-desk__status-group">
          <span className="welcome-desk__status-item">
            <FileIcon
              name={activeName}
              unsized
              plain
              className="welcome-desk__status-icon"
            />
            <span className="welcome-desk__status-text">
              {KIND_LABEL[kindOf(activeName)]}
            </span>
          </span>
          <span className="welcome-desk__status-item">
            <span className="welcome-desk__status-text">
              /{(activeFolder && nodes[activeFolder]?.name) || "root"}
            </span>
          </span>
          <span className="welcome-desk__status-item">
            <IconFlask aria-hidden className="welcome-desk__status-icon" />
            <span className="welcome-desk__status-text">
              {saveState === "saving"
                ? "Saving…"
                : "Sandbox · resets on reload"}
            </span>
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

/**
 * One file in its real editor, under a file bar: the path, the editor's own
 * controls (portalled in through FileBarSlot, as in the app) and, for kinds
 * with a viewer, the Edit / View switch. A trimmed `FilePane` from
 * EditorArea: no Ask AI, download, history or Home snapshot.
 */
function DeskEditor({ id }: { id: string }) {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const savedMode = useAppSelector((s) => s.tabs.modes[id]);
  const name = nodes[id]?.name ?? "";
  const kind = kindOf(name);
  const viewer = kindDef(kind).modes;
  const mode: TabMode = viewer ? (savedMode ?? viewer) : "edit";
  const state = useFileContent(id);
  const isDark = !useActiveTheme().isLight;
  const [barSlot, setBarSlot] = React.useState<HTMLDivElement | null>(null);
  // Every editor autosaves; there is no Save button to wire up here.
  const registerSave = React.useCallback<
    PaneProps["registerSave"]
  >(() => {}, []);
  const path = getPath(nodes, id);
  const raw = kind === "csv" || kind === "schema";

  let body: React.ReactNode;
  if (state.status === "ready") {
    body = renderPane(kind, {
      id,
      name,
      content: state.content,
      isDark,
      autoFocus: false,
      registerSave,
      mode,
    });
  } else if (state.status === "error") {
    body = (
      <p
        className="welcome-desk__editor-message"
        data-testid="welcome-desk-preview-editor-error-message"
      >
        Could not read this file: {state.error}
      </p>
    );
  } else {
    body = <PaneSkeleton kind={kind} mode={mode} name={name} id={id} />;
  }

  return (
    <m.section
      aria-label={name}
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0, transition: quick }}
      className="welcome-desk__editor"
    >
      <div className="welcome-desk__file-bar">
        <nav aria-label="Path" className="welcome-desk__path">
          {path.map((part, i) => (
            <React.Fragment key={i}>
              {i > 0 ? (
                <span aria-hidden className="welcome-desk__path-sep">
                  /
                </span>
              ) : null}
              {i === path.length - 1 ? (
                <span className="welcome-desk__path-file">
                  <FileIcon
                    name={name}
                    unsized
                    plain
                    className="welcome-desk__path-icon"
                  />
                  {part}
                </span>
              ) : (
                <span className="welcome-desk__path-folder">{part}</span>
              )}
            </React.Fragment>
          ))}
        </nav>
        <ScrollRow
          className="welcome-desk__toolbar"
          align="end"
          label="toolbar"
          contentRef={setBarSlot}
          testId="welcome-desk-preview-toolbar"
        />
        {viewer ? (
          <ButtonGroup role="radiogroup" aria-label="Mode">
            {(["edit", "view"] as const).map((value) => (
              <PaneBarButton
                key={value}
                role="radio"
                aria-checked={mode === value}
                data-active={mode === value || undefined}
                label={
                  value === "edit"
                    ? raw
                      ? "Raw"
                      : "Edit"
                    : kind === "csv"
                      ? "Table"
                      : "View"
                }
                hint={
                  value === "edit"
                    ? raw
                      ? "Edit the raw text source"
                      : "Edit this file"
                    : kind === "csv"
                      ? "Show as a sortable table"
                      : "Read-only preview"
                }
                onClick={() =>
                  dispatch(tabsActions.modeSet({ id, mode: value }))
                }
                data-testid={`welcome-desk-preview-mode-${value}-button`}
              >
                {value === "edit" ? (
                  raw ? (
                    <IconCode aria-hidden />
                  ) : (
                    <IconEdit aria-hidden />
                  )
                ) : kind === "csv" ? (
                  <IconTable aria-hidden />
                ) : (
                  <IconEye aria-hidden />
                )}
              </PaneBarButton>
            ))}
          </ButtonGroup>
        ) : null}
      </div>
      <div className="welcome-desk__editor-body">
        <ErrorBoundary
          data-testid="welcome-desk-preview-editor"
          message="This editor could not load."
          retryLabel="Try again"
        >
          <FileBarSlotProvider slot={barSlot}>
            <React.Suspense
              fallback={
                <PaneSkeleton
                  kind={kind}
                  mode={mode}
                  name={name}
                  id={id}
                />
              }
            >
              {body}
            </React.Suspense>
          </FileBarSlotProvider>
        </ErrorBoundary>
      </div>
    </m.section>
  );
}
