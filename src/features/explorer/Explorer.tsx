import {
  IconAlertTriangle,
  IconCheck,
  IconDragDrop,
  IconFiles,
  IconX,
  IconFilePlus,
  IconFolderPlus,
  IconFoldUp,
  IconFoldDown,
  IconLayoutSidebarLeftCollapse,
  IconNotebook,
  IconUpload,
  IconFileExport,
  IconDatabaseExport,
  IconDatabaseImport,
  IconArrowsSort,
  IconDots,
  IconLayoutDashboard,
} from "@tabler/icons-react";
import { AnimatePresence, m, type Variants } from "motion/react";
import * as React from "react";

import { BentoLogo } from "@/components/bento-logo";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarFooter,
  SidebarHeader,
  SidebarTitle,
} from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { useCoarsePointer } from "@/lib/use-media-query";
import { useStableCallback } from "@/lib/use-stable-callback";
import { enter, exit } from "@/lib/motion";
import { Unfold } from "@/components/unfold";
import * as ui from "@/lib/ui-styles";
import {
  collapseAll,
  commitCreate,
  type DropPosition,
  duplicateNode,
  expandAll,
  exportWorkspace,
  moveNodes,
  openFile,
  shiftNode,
  SORT_OPTIONS,
  sortChildren,
  validateName,
} from "@/store/actions";
import { fsActions, type NodeType } from "@/store/fs-slice";
import { useAppDispatch, useAppSelector, useAppStore } from "@/store";
import {
  getPath,
  getTargetFolderId,
  selectTreeNodes,
  useDisabledKinds,
} from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";
import {
  getDraggingIds,
  getNodePayload,
  hasFilePayload,
  hasNodePayload,
} from "@/features/explorer/dnd";
import { ContentResults } from "@/features/explorer/ContentResults";
import { droppedEntries, routeImport } from "@/features/explorer/import-queue";
import { useCopyText } from "@/features/explorer/copy-text";
import { SelectionActions } from "@/features/explorer/selection-actions";
import { ExplorerSearch } from "@/features/explorer/ExplorerSearch";
import { ModeSwitch } from "@/features/home/ModeSwitch";
import { NameInput } from "@/features/explorer/NameInput";
import { computeTreeFilter } from "@/features/explorer/tree-filter";
import { IndentGuides, rowPadding, TreeRow } from "@/features/explorer/TreeRow";
import {
  rowKey,
  TreeWindow,
  WINDOW_FROM,
} from "@/features/explorer/TreeWindow";
import {
  type TreeRow as VisibleRow,
  useVisibleRows,
} from "@/features/explorer/use-visible-rows";
import { FileIcon, FolderIcon } from "@/lib/file-icons";
import { suggestFileNames } from "@/lib/file-types";

const NO_MOTION = { duration: 0 };

/** Type-to-jump: keys typed within this many ms build one prefix. */
const TYPEAHEAD_RESET = 700;

/** How long the footer's "Copied path" confirmation stays. */
const FLASH_MS = 1600;

type NodeRow = Extract<VisibleRow, { kind: "node" }>;

const EMPTY_SET: ReadonlySet<string> = new Set();

/**
 * Row fold/unfold. `custom` = "instant": the change came with a tab switch
 * (opening a file auto-expands its ancestors and scrolls the row into view),
 * so the rows must be at full height at once or the scroll lands short and
 * the tree visibly jumps. Only direct folder toggles animate.
 */
const ROW_VARIANTS: Variants = {
  folded: (instant: boolean) => ({
    height: 0,
    opacity: 0,
    pointerEvents: "none",
    transition: instant ? NO_MOTION : exit,
  }),
  unfolded: (instant: boolean) =>
    instant
      ? {
          height: "auto",
          opacity: 1,
          pointerEvents: "auto",
          transition: NO_MOTION,
        }
      : {
          height: "auto",
          opacity: 1,
          pointerEvents: "auto",
          transition: enter,
        },
};

/**
 * The left pane: a file tree with VS Code–style inline create / rename,
 * keyboard navigation, drag-to-move, OS file drop-to-import, and a
 * confirmation step before anything is deleted.
 *
 * A search bar sits under the header ({@link ExplorerSearch}): it filters
 * the tree by name or file type — matches stay in their folders, which
 * open by themselves — or searches inside files ({@link ContentResults}).
 *
 * A tree of more than {@link WINDOW_FROM} rows draws only the ones in view
 * ({@link TreeWindow}); a smaller one draws them all and animates folding.
 *
 * Double-clicking the empty space below the rows starts a new file in the
 * root, as in VS Code (the first click has cleared the selection).
 *
 * Tree keys beyond the arrows: type a name's first letters to jump to it,
 * `/` or ⌘F to search, ⌘D duplicate, ⌘⇧C copy path, Esc clears the
 * selection and then the filter.
 */
export function Explorer() {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const nodes = useAppSelector(selectTreeNodes);
  const search = useAppSelector((s) => s.ui.explorerSearch);
  const fileTags = useAppSelector((s) => s.meta.fileTags);
  const flash = useAppSelector((s) => s.ui.explorerFlash);
  const copy = useCopyText();
  // Filtering a big tree re-walks it: let typing stay ahead of that.
  const query = React.useDeferredValue(search.query);
  const contentMode = search.mode === "content" && query.trim() !== "";
  const filter = React.useMemo(
    () =>
      computeTreeFilter(
        nodes,
        search.mode === "name" ? query : "",
        search.kinds,
        search.tags,
        fileTags,
      ),
    [nodes, query, search.mode, search.kinds, search.tags, fileTags],
  );
  // Folders the filter opened that the user closed again, until the filter
  // changes.
  const filterKey = `${search.mode}|${query}|${search.kinds.join(",")}|${search.tags.join(",")}`;
  const [filterCollapsed, setFilterCollapsed] = React.useState({
    key: filterKey,
    ids: new Set<string>() as ReadonlySet<string>,
  });
  const collapsedIds =
    filterCollapsed.key === filterKey ? filterCollapsed.ids : EMPTY_SET;
  const rows = useVisibleRows(filter, collapsedIds);
  const draft = useAppSelector((s) => s.fs.draft);
  // Switching remounts the rows. That would lose the one being dragged (a
  // folder can open under a drag), so it waits for the drag to end; and the
  // name being typed, so it waits for that too unless the tree got far larger.
  const large = rows.length > WINDOW_FROM;
  const [windowed, setWindowed] = React.useState(large);
  const naming = draft !== null && (windowed || rows.length <= 2 * WINDOW_FROM);
  if (windowed !== large && !naming && getDraggingIds().length === 0) {
    setWindowed(large);
  }
  // A drag can end without changing any state: this lets the switch happen.
  const [, onDragEnded] = React.useReducer((n: number) => n + 1, 0);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const resultsRef = React.useRef<HTMLDivElement>(null);
  const selectedId = useAppSelector((s) => s.fs.selectedId);
  const selectionCount = useAppSelector((s) => s.fs.selectedIds.length);
  // Rows that change in the same render as the active tab snap instead of
  // animating (see ROW_VARIANTS).
  // A new filter swaps many rows at once: they snap too.
  const activeId = useAppSelector((s) => s.tabs.activeId);
  const lastActiveId = React.useRef(activeId);
  const lastFilter = React.useRef(filter);
  const instantRows =
    lastActiveId.current !== activeId || lastFilter.current !== filter;
  React.useEffect(() => {
    lastActiveId.current = activeId;
    lastFilter.current = filter;
  }, [activeId, filter]);
  const treeRef = React.useRef<HTMLDivElement>(null);
  // undefined = no drop in progress, null = root, string = folder id.
  const [dropTarget, setDropTarget] = React.useState<
    string | null | undefined
  >();
  // Row + edge where a reorder drop would land (insertion line).
  const [dropLine, setDropLineState] = React.useState<
    { id: string; position: DropPosition } | undefined
  >();
  const setDropLine = React.useCallback(
    (next: { id: string; position: DropPosition } | undefined) =>
      setDropLineState((prev) =>
        prev?.id === next?.id && prev?.position === next?.position
          ? prev
          : next,
      ),
    [],
  );
  const notice = useAppSelector((s) => s.ui.explorerNotice);
  const setNotice = (text: string | null) =>
    dispatch(uiActions.explorerNoticeSet(text));
  const isEmpty = Object.keys(nodes).length === 0 && !draft;
  const noMatches = filter !== null && rows.length === 0 && !isEmpty;

  /** Opens or closes a folder row: filter-opened folders only for now. */
  const setRowOpen = React.useCallback(
    (row: NodeRow, open: boolean) => {
      if (row.filterOpen) {
        const next = new Set(collapsedIds);
        if (open) next.delete(row.node.id);
        else next.add(row.node.id);
        setFilterCollapsed({ key: filterKey, ids: next });
      } else {
        dispatch(fsActions.expandedSet({ id: row.node.id, open }));
      }
    },
    [collapsedIds, filterKey, dispatch],
  );
  const setOpenById = useStableCallback((id: string, open: boolean) => {
    const row = rows.find(
      (r): r is NodeRow => r.kind === "node" && r.node.id === id,
    );
    if (row) setRowOpen(row, open);
  });

  // A new item is named in the tree: drop the filter so its row can show.
  React.useEffect(() => {
    if (draft?.mode === "create" && filter) {
      dispatch(uiActions.explorerSearchCleared());
    }
  }, [draft, filter, dispatch]);

  // The "Copied path" confirmation fades after a moment.
  React.useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(
      () => dispatch(uiActions.explorerFlashSet(null)),
      FLASH_MS,
    );
    return () => clearTimeout(timer);
  }, [flash, dispatch]);

  const focusSearch = () => {
    searchRef.current?.focus();
    searchRef.current?.select();
  };

  /** ↓ / Esc from the search field: into the hits, or the tree. */
  const leaveSearch = () => {
    if (contentMode) {
      resultsRef.current
        ?.querySelector<HTMLElement>("[data-result-item]")
        ?.focus();
      return;
    }
    treeRef.current?.focus({ preventScroll: true });
    const first =
      rows.find(
        (r): r is NodeRow => r.kind === "node" && r.match !== undefined,
      ) ?? rows.find((r): r is NodeRow => r.kind === "node");
    const { selectedId: sel } = store.getState().fs;
    const selVisible = rows.some((r) => r.kind === "node" && r.node.id === sel);
    if (first && !selVisible) dispatch(fsActions.selected(first.node.id));
  };

  /** ↵ in the search field: open the best match. */
  const submitSearch = () => {
    if (contentMode) {
      // The first matching line: opens its file at the match.
      resultsRef.current
        ?.querySelector<HTMLElement>(
          "[data-result-item]:not([data-result-header])",
        )
        ?.click();
      return;
    }
    const first = rows.find(
      (r): r is NodeRow =>
        r.kind === "node" && r.match !== undefined && r.node.type === "file",
    );
    if (first) dispatch(openFile(first.node.id));
    else leaveSearch();
  };

  // Type-to-jump prefix and when it was last extended.
  const typeahead = React.useRef({ text: "", at: 0 });
  // Keep the selected row in view as the selection moves.
  React.useEffect(() => {
    if (!selectedId) return;
    document
      .getElementById(`tree-row-${selectedId}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [selectedId]);

  // Return focus to the tree when an inline input closes.
  const hadDraft = React.useRef(false);
  React.useEffect(() => {
    // Only when focus fell to <body> — a new file's editor may have claimed it.
    if (
      hadDraft.current &&
      !draft &&
      document.activeElement === document.body
    ) {
      treeRef.current?.focus({ preventScroll: true });
    }
    hadDraft.current = Boolean(draft);
  }, [draft]);

  const startCreate = (nodeType: NodeType) => {
    const { nodes: all, selectedId: sel } = store.getState().fs;
    dispatch(
      fsActions.draftStarted({
        mode: "create",
        nodeType,
        parentId: getTargetFolderId(all, sel),
      }),
    );
  };

  // The tree's empty space: the scroller itself, or the spare room under the
  // last row.
  const spareRef = React.useRef<HTMLDivElement>(null);
  const onEmptySpace = (e: React.MouseEvent) =>
    e.target === e.currentTarget || e.target === spareRef.current;
  // Where a double-click began. Closing a folder with its first click can pull
  // empty space under the pointer for the second.
  const clickedEmpty = React.useRef(false);

  const handleExternalDrop = useStableCallback(
    async (files: File[], parentId: string | null) => {
      // Dropped folders keep their tree; folders or taken names go through
      // the import dialog first (see `routeImport`).
      const entries = await droppedEntries(files);
      const skipped = await dispatch(routeImport(entries, parentId));
      setNotice(
        skipped.length ? `Skipped unsupported: ${skipped.join(", ")}` : null,
      );
    },
  );

  const visibleIds = React.useMemo(
    () => rows.flatMap((r) => (r.kind === "node" ? [r.node.id] : [])),
    [rows],
  );

  /** Selects every visible row from the anchor to `id` (Shift). */
  const selectRangeTo = (id: string) => {
    const { anchorId } = store.getState().fs;
    const a = anchorId ? visibleIds.indexOf(anchorId) : -1;
    const b = visibleIds.indexOf(id);
    if (a < 0 || b < 0) {
      dispatch(fsActions.selected(id));
      return;
    }
    const [lo, hi] = a < b ? [a, b] : [b, a];
    dispatch(
      fsActions.selectionSet({
        ids: visibleIds.slice(lo, hi + 1),
        focusId: id,
      }),
    );
  };

  const onSelectClick = useStableCallback((e: React.MouseEvent, id: string) => {
    if (e.shiftKey) {
      selectRangeTo(id);
      return true;
    }
    if (e.metaKey || e.ctrlKey) {
      dispatch(fsActions.selectionToggled(id));
      return true;
    }
    return false;
  });

  /** A drag from a selected row carries the whole selection, in tree order. */
  const getDragIds = useStableCallback((id: string) => {
    const { selectedIds } = store.getState().fs;
    if (!selectedIds.includes(id)) return [id];
    const picked = new Set(selectedIds);
    return visibleIds.filter((v) => picked.has(v));
  });

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (draft) return;
    const nodeRows = rows.filter((r): r is NodeRow => r.kind === "node");
    const index = nodeRows.findIndex((r) => r.node.id === selectedId);
    const currentRow = index >= 0 ? nodeRows[index] : undefined;
    const current = currentRow?.node;
    const mod = e.metaKey || e.ctrlKey;
    const { selectedIds } = store.getState().fs;
    const select = (i: number, extend = false) => {
      const row = nodeRows[Math.max(0, Math.min(nodeRows.length - 1, i))];
      if (!row) return;
      if (extend) selectRangeTo(row.node.id);
      else dispatch(fsActions.selected(row.node.id));
    };

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "a") {
      e.preventDefault();
      if (visibleIds.length) {
        dispatch(
          fsActions.selectionSet({
            ids: visibleIds,
            focusId: selectedId ?? visibleIds[0],
          }),
        );
      }
      return;
    }

    // `/` or ⌘F: to the search field.
    if (
      (e.key === "/" && !mod && !e.altKey) ||
      (mod && !e.shiftKey && e.key.toLowerCase() === "f")
    ) {
      e.preventDefault();
      focusSearch();
      return;
    }

    // ⌘D duplicates the focused row.
    if (mod && !e.shiftKey && e.key.toLowerCase() === "d") {
      e.preventDefault();
      if (current && selectedIds.length <= 1)
        void dispatch(duplicateNode(current.id));
      return;
    }

    // ⌘⇧C copies the selection's paths.
    if (mod && e.shiftKey && e.key.toLowerCase() === "c") {
      e.preventDefault();
      if (!current) return;
      const ids =
        selectedIds.length > 1 ? getDragIds(current.id) : [current.id];
      const all = store.getState().fs.nodes;
      void copy(
        ids.map((id) => getPath(all, id).join("/")).join("\n"),
        ids.length > 1 ? `${ids.length} paths` : "path",
      );
      return;
    }

    // Alt+↑ / Alt+↓ moves the focused row among its siblings.
    if (e.altKey && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault();
      if (current)
        dispatch(shiftNode(current.id, e.key === "ArrowUp" ? -1 : 1));
      return;
    }

    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        select(index + 1, e.shiftKey);
        break;
      case "ArrowUp":
        e.preventDefault();
        select(index < 0 ? nodeRows.length - 1 : index - 1, e.shiftKey);
        break;
      case "Home":
        e.preventDefault();
        select(0);
        break;
      case "End":
        e.preventDefault();
        select(nodeRows.length - 1);
        break;
      case "ArrowRight":
        if (!currentRow || current?.type !== "folder") break;
        e.preventDefault();
        if (!currentRow.open) setRowOpen(currentRow, true);
        else select(index + 1);
        break;
      case "ArrowLeft":
        if (!currentRow || !current) break;
        e.preventDefault();
        if (current.type === "folder" && currentRow.open) {
          setRowOpen(currentRow, false);
        } else if (current.parentId) {
          dispatch(fsActions.selected(current.parentId));
        }
        break;
      case " ":
        if (!currentRow || !current) break;
        e.preventDefault();
        if (current.type === "folder") setRowOpen(currentRow, !currentRow.open);
        else dispatch(openFile(current.id));
        break;
      // Enter renames the one selected item (Finder-style); F2 too.
      case "Enter":
      case "F2":
        if (!current || selectedIds.length > 1) break;
        e.preventDefault();
        dispatch(fsActions.draftStarted({ mode: "rename", id: current.id }));
        break;
      case "Delete":
      case "Backspace":
        if (!current || (e.key === "Backspace" && !(e.metaKey || e.ctrlKey)))
          break;
        e.preventDefault();
        dispatch(
          uiActions.deleteRequested(
            selectedIds.length > 1 ? getDragIds(current.id) : current.id,
          ),
        );
        break;
      case "*":
        e.preventDefault();
        dispatch(
          expandAll(
            current?.type === "folder"
              ? current.id
              : (current?.parentId ?? null),
          ),
        );
        break;
      case "Escape":
        // First the selection, then the filter.
        if (selectedIds.length) dispatch(fsActions.selected(null));
        else if (filter) dispatch(uiActions.explorerSearchCleared());
        break;
      default:
        typeAhead(e, nodeRows, index);
    }
  };

  /**
   * Type-to-jump: letters typed in quick succession select the next row
   * whose name starts with them (one repeated letter cycles through rows
   * starting with it).
   */
  const typeAhead = (
    e: React.KeyboardEvent,
    nodeRows: NodeRow[],
    index: number,
  ) => {
    if (e.key.length !== 1 || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === " " || e.key === "*") return;
    const now = performance.now();
    const state = typeahead.current;
    const fresh = now - state.at > TYPEAHEAD_RESET;
    const text = (fresh ? "" : state.text) + e.key.toLowerCase();
    state.text = text;
    state.at = now;
    // One letter repeated (“bbb”) cycles rows starting with “b”.
    const cycling = [...text].every((c) => c === text[0]);
    const prefix = cycling ? text[0] : text;
    const start = cycling || fresh ? index + 1 : Math.max(index, 0);
    for (let i = 0; i < nodeRows.length; i++) {
      const row = nodeRows[(start + i) % nodeRows.length];
      if (row.node.name.toLowerCase().startsWith(prefix)) {
        e.preventDefault();
        dispatch(fsActions.selected(row.node.id));
        return;
      }
    }
  };

  const summary = contentMode ? null : filter ? (
    <>
      {filter.fileCount} of {filter.totalFiles} file
      {filter.totalFiles === 1 ? "" : "s"}
      {search.kinds.length ? " · type filter on" : ""}
    </>
  ) : null;

  const renderRow = (row: VisibleRow) =>
    row.kind === "node" ? (
      <TreeRow
        node={row.node}
        depth={row.depth}
        open={row.open}
        onSetOpen={setOpenById}
        position={row.position}
        siblings={row.siblings}
        match={row.match}
        isDropTarget={row.node.type === "folder" && dropTarget === row.node.id}
        onDropTarget={setDropTarget}
        dropLine={dropLine?.id === row.node.id ? dropLine.position : undefined}
        onDropLine={setDropLine}
        onExternalDrop={handleExternalDrop}
        onSelectClick={onSelectClick}
        getDragIds={getDragIds}
      />
    ) : (
      <DraftRow parentId={row.parentId} depth={row.depth} />
    );

  const headerRef = React.useRef<HTMLDivElement>(null);
  const fold = useHeaderFold(headerRef);
  const openImport = () =>
    dispatch(
      uiActions.importOpened(
        getTargetFolderId(store.getState().fs.nodes, selectedId),
      ),
    );
  const openHub = () => dispatch(uiActions.hubOpened("dashboard"));
  const openExport = () => dispatch(uiActions.unifiedExportSet(true));
  const backup = () => void dispatch(exportWorkspace());
  const restore = () => dispatch(uiActions.workspaceImportSet(true));

  return (
    <Sidebar data-testid="explorer" texture="none" className="h-full">
      <SidebarHeader ref={headerRef} className="explorer-header">
        <SidebarTitle className="explorer-header__title">
          <BentoLogo title="Bento" className="explorer-header__logo" />
        </SidebarTitle>
        <ButtonGroup aria-label="Create">
          <HeaderAction label="New file" onClick={() => startCreate("file")}>
            <IconFilePlus />
          </HeaderAction>
          {fold >= FOLD.newFolder ? null : (
            <HeaderAction
              label="New folder"
              onClick={() => startCreate("folder")}
            >
              <IconFolderPlus />
            </HeaderAction>
          )}
          {fold >= FOLD.importHub ? null : (
            <HeaderAction
              label="Import files from your computer"
              onClick={openImport}
            >
              <IconUpload />
            </HeaderAction>
          )}
          {fold >= FOLD.exports ? null : (
            <>
              <HeaderAction
                label="Export files as one PDF"
                onClick={openExport}
              >
                <IconFileExport />
              </HeaderAction>
              <HeaderAction
                label="Export workspace backup (all files and state)"
                onClick={backup}
              >
                <IconDatabaseExport />
              </HeaderAction>
              <HeaderAction label="Import workspace backup" onClick={restore}>
                <IconDatabaseImport />
              </HeaderAction>
            </>
          )}
        </ButtonGroup>
        {fold >= FOLD.folders ? (
          <MoreActions
            fold={fold}
            onNewFolder={() => startCreate("folder")}
            onImport={openImport}
            onHub={openHub}
            onExport={openExport}
            onBackup={backup}
            onRestore={restore}
          />
        ) : (
          <ButtonGroup aria-label="Folders">
            <HeaderAction
              label="Expand all folders"
              onClick={() => dispatch(expandAll())}
            >
              <IconFoldDown />
            </HeaderAction>
            <HeaderAction
              label="Collapse all folders"
              onClick={() => dispatch(collapseAll())}
            >
              <IconFoldUp />
            </HeaderAction>
            <SortAction />
          </ButtonGroup>
        )}
        {fold >= FOLD.importHub ? null : (
          <HeaderAction
            label="Workspace: dashboard, tags, smart folders, links and more"
            testId="explorer-workspace-hub-button"
            onClick={openHub}
          >
            <IconLayoutDashboard />
          </HeaderAction>
        )}
        <ModeSwitch testId="explorer-mode-switch" />
        <HeaderAction
          label="Hide sidebar"
          onClick={() => dispatch(uiActions.sidebarSet(false))}
        >
          <IconLayoutSidebarLeftCollapse />
        </HeaderAction>
      </SidebarHeader>

      {isEmpty ? null : (
        <ExplorerSearch
          inputRef={searchRef}
          onSubmit={submitSearch}
          onLeave={leaveSearch}
          summary={summary}
        />
      )}

      {contentMode ? (
        <ContentResults
          query={query}
          kinds={search.kinds}
          tags={search.tags}
          listRef={resultsRef}
          onExit={focusSearch}
        />
      ) : (
        /* The tree's own scroller (SidebarContent's classes), as a motion
          element: `layoutScroll` keeps the sliding selection fill on target
          while keyboard navigation scrolls the selected row into view. */
        <m.div
          ref={treeRef}
          layoutScroll
          data-slot="sidebar-content"
          role="tree"
          aria-multiselectable
          aria-label="Files"
          tabIndex={0}
          aria-activedescendant={
            selectedId ? `tree-row-${selectedId}` : undefined
          }
          onKeyDown={onKeyDown}
          onClickCapture={(e) => {
            if (e.detail <= 1) clickedEmpty.current = onEmptySpace(e);
          }}
          onClick={(e) => {
            if (onEmptySpace(e)) dispatch(fsActions.selected(null));
          }}
          onDoubleClick={(e) => {
            if (onEmptySpace(e) && clickedEmpty.current) startCreate("file");
          }}
          onDragOver={(e) => {
            if (!hasNodePayload(e) && !hasFilePayload(e)) return;
            e.preventDefault();
            setDropTarget(null);
            setDropLine(undefined);
          }}
          onDragEndCapture={onDragEnded}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setDropTarget(undefined);
              setDropLine(undefined);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            setDropTarget(undefined);
            setDropLine(undefined);
            const ids = getNodePayload(e);
            if (ids.length) dispatch(moveNodes(ids, null));
            else if (e.dataTransfer.files.length) {
              void handleExternalDrop(Array.from(e.dataTransfer.files), null);
            }
          }}
          className={cn(
            "min-h-0 flex-1 overflow-y-auto",
            "focus-visible:ring-app-border-accent py-1 outline-none focus-visible:ring-1 focus-visible:ring-inset",
            dropTarget === null && "bg-app-accent-faint",
          )}
        >
          {windowed ? (
            <TreeWindow
              rows={rows}
              initialOffset={() => treeRef.current?.scrollTop ?? 0}
              renderRow={renderRow}
            />
          ) : (
            /* Rows unfold when a folder expands and fold away when it
              collapses (or a node is deleted). `initial={false}`: the first
              render — and re-showing the sidebar — paints the tree without
              animating it. */
            <AnimatePresence initial={false} custom={instantRows}>
              {rows.map((row) => (
                <Unfold
                  key={rowKey(row)}
                  custom={instantRows}
                  variants={ROW_VARIANTS}
                  initial="folded"
                  animate="unfolded"
                  exit="folded"
                >
                  {renderRow(row)}
                </Unfold>
              ))}
            </AnimatePresence>
          )}
          {isEmpty ? (
            <EmptyState
              onNewFile={() => startCreate("file")}
              onNewFolder={() => startCreate("folder")}
              onImport={() => dispatch(uiActions.importOpened(null))}
            />
          ) : noMatches ? (
            <NoMatches
              query={search.query}
              onClear={() => {
                dispatch(uiActions.explorerSearchCleared());
                focusSearch();
              }}
            />
          ) : (
            // Spare room below the last row: a click clears the selection, a
            // double-click names a new file and a drop lands in the root.
            <div
              ref={spareRef}
              className="h-16"
              data-testid="explorer-spare-area"
            />
          )}
        </m.div>
      )}

      {/* Shown only while there is something to say: a multi-selection, a
          "Copied" confirmation or an import notice. */}
      {selectionCount > 1 || notice || flash ? (
        <SidebarFooter className="gap-3">
          {flash ? (
            <span
              className="explorer-footer__item explorer-footer__item--flash"
              data-testid="explorer-flash-message"
              role="status"
            >
              <IconCheck aria-hidden className="explorer-footer__icon" />
              {flash}
            </span>
          ) : null}
          {selectionCount > 1 ? (
            <span
              className="explorer-footer__item"
              data-testid="explorer-selection-count"
              title="⌘/Ctrl-click to add or remove · Shift-click for a range · Esc to clear"
            >
              <IconFiles aria-hidden className="explorer-footer__icon" />
              {selectionCount} selected
            </span>
          ) : null}
          {selectionCount > 1 ? <SelectionActions /> : null}
          {notice ? (
            <button
              type="button"
              data-testid="explorer-notice-dismiss-button"
              onClick={() => setNotice(null)}
              className="explorer-footer__notice"
              title={`${notice} — click to dismiss`}
              aria-label={`${notice}. Dismiss`}
            >
              <IconAlertTriangle
                aria-hidden
                className="explorer-footer__icon"
              />
              <span className="explorer-footer__notice-text">{notice}</span>
              <IconX aria-hidden className="explorer-footer__icon" />
            </button>
          ) : null}
        </SidebarFooter>
      ) : null}
    </Sidebar>
  );
}

function DraftRow({
  parentId,
  depth,
}: {
  parentId: string | null;
  depth: number;
}) {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector(selectTreeNodes);
  const draft = useAppSelector((s) => s.fs.draft);
  const disabledKinds = useDisabledKinds();
  const suggest = React.useCallback(
    (name: string) => suggestFileNames(name, disabledKinds),
    [disabledKinds],
  );
  const nodeType = draft?.mode === "create" ? draft.nodeType : "file";
  const validate = React.useCallback(
    (v: string) => validateName(nodes, parentId, v, nodeType),
    [nodes, parentId, nodeType],
  );
  if (draft?.mode !== "create") return null;
  const isFolder = draft.nodeType === "folder";

  return (
    <div
      role="treeitem"
      aria-level={depth + 1}
      aria-selected
      data-testid="tree-draft-row"
      className="tree-row tree-row--draft tree-row--editing"
      style={{ paddingLeft: rowPadding(depth) }}
    >
      <IndentGuides depth={depth} />
      <span className="size-4 shrink-0" />
      {isFolder ? <FolderIcon open={false} /> : <FileIcon name="new.md" />}
      <NameInput
        data-testid="tree-create-input"
        placeholder={isFolder ? "Folder name" : "File name (.md by default)"}
        validate={validate}
        suggest={isFolder ? undefined : suggest}
        onCommit={(v) => dispatch(commitCreate(v))}
        onCancel={() => dispatch(fsActions.draftCancelled())}
      />
    </div>
  );
}

/**
 * What folds into the header's "More" menu as the sidebar narrows, in
 * order; each level folds everything before it too:
 * 1. `folders`: expand / collapse / sort.
 * 2. `exports`: export PDF, workspace backup / restore.
 * 3. `importHub`: import files, the workspace hub.
 * 4. `newFolder`: new folder. New file, the mode switch and hide stay.
 */
const FOLD = { folders: 1, exports: 2, importHub: 3, newFolder: 4 } as const;
const FOLD_MAX = FOLD.newFolder;

/** The header's width with nothing squeezed: every child at its natural size. */
function naturalWidth(el: HTMLElement) {
  const prev = el.style.width;
  el.style.width = "max-content";
  const width = el.getBoundingClientRect().width;
  el.style.width = prev;
  return width;
}

/** One step towards the fold level whose measured width fits `width`. */
function nextFold(fold: number, need: number[], width: number) {
  if (fold < FOLD_MAX && need[fold] > width + 0.5) return fold + 1;
  const above = need[fold - 1];
  if (fold > 0 && above !== undefined && above <= width + 0.5) return fold - 1;
  return fold;
}

/**
 * Folds header actions into "More" (see `FOLD`) until the row fits, so the
 * toolbar never runs past the edge of a narrow sidebar or over the logo.
 * Each level's natural width is measured from the real row the first time
 * it renders — buttons, groups, gaps and padding as styled, no estimates.
 * Starts unfolded and steps one level per pass before paint; unfolds again
 * once the level above fits. Touch screens keep every action: their header
 * wraps onto a second row instead.
 */
function useHeaderFold(ref: React.RefObject<HTMLDivElement | null>) {
  const coarse = useCoarsePointer();
  const [fold, setFold] = React.useState(0);
  // Natural row width per fold level, measured as each one renders.
  const need = React.useRef<number[]>([]);

  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (coarse) {
      need.current = [];
      setFold(0);
      return;
    }
    need.current[fold] = naturalWidth(el);
    const width = el.getBoundingClientRect().width;
    setFold((f) => nextFold(f, need.current, width));
  }, [fold, coarse, ref]);

  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el || coarse) return;
    const observer = new ResizeObserver(() => {
      const width = el.getBoundingClientRect().width;
      setFold((f) => nextFold(f, need.current, width));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [coarse, ref]);

  return coarse ? 0 : fold;
}

/**
 * "More actions" menu for a narrow header: whatever `fold` took out of the
 * row (see `FOLD`), grouped as create / workspace / folders.
 */
function MoreActions({
  fold,
  onNewFolder,
  onImport,
  onHub,
  onExport,
  onBackup,
  onRestore,
}: {
  fold: number;
  onNewFolder: () => void;
  onImport: () => void;
  onHub: () => void;
  onExport: () => void;
  onBackup: () => void;
  onRestore: () => void;
}) {
  const dispatch = useAppDispatch();
  // Items that hand focus elsewhere (a name field, a dialog) keep the menu
  // from pulling it back to its trigger as it closes.
  const handOff = React.useRef(false);
  const handingOff = (run: () => void) => () => {
    handOff.current = true;
    run();
  };
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="More actions"
              data-testid="explorer-more-button"
              className="explorer-header__action"
            >
              <IconDots />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom">More actions</TooltipContent>
      </Tooltip>
      <DropdownMenuContent
        align="end"
        onCloseAutoFocus={(e) => {
          if (handOff.current) e.preventDefault();
          handOff.current = false;
        }}
      >
        {fold >= FOLD.importHub ? (
          <>
            {fold >= FOLD.newFolder ? (
              <DropdownMenuItem
                data-testid="explorer-more-new-folder-item"
                onSelect={handingOff(onNewFolder)}
              >
                <IconFolderPlus />
                New folder
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              data-testid="explorer-more-import-item"
              onSelect={handingOff(onImport)}
            >
              <IconUpload />
              Import files
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              data-testid="explorer-more-hub-item"
              onSelect={handingOff(onHub)}
            >
              <IconLayoutDashboard />
              Workspace hub
            </DropdownMenuItem>
          </>
        ) : null}
        {fold >= FOLD.exports ? (
          <>
            <DropdownMenuItem
              data-testid="explorer-more-export-pdf-item"
              onSelect={handingOff(onExport)}
            >
              <IconFileExport />
              Export files as one PDF
            </DropdownMenuItem>
            <DropdownMenuItem
              data-testid="explorer-more-backup-item"
              onSelect={onBackup}
            >
              <IconDatabaseExport />
              Export workspace backup
            </DropdownMenuItem>
            <DropdownMenuItem
              data-testid="explorer-more-restore-item"
              onSelect={handingOff(onRestore)}
            >
              <IconDatabaseImport />
              Import workspace backup
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        ) : null}
        <DropdownMenuItem
          data-testid="explorer-more-expand-item"
          onSelect={() => dispatch(expandAll())}
        >
          <IconFoldDown />
          Expand all folders
        </DropdownMenuItem>
        <DropdownMenuItem
          data-testid="explorer-more-collapse-item"
          onSelect={() => dispatch(collapseAll())}
        >
          <IconFoldUp />
          Collapse all folders
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger data-testid="explorer-more-sort-item">
            <IconArrowsSort />
            Sort all folders by
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {SORT_OPTIONS.map((option) => (
              <DropdownMenuItem
                key={option.key}
                data-testid={`explorer-more-sort-${option.key}-item`}
                onSelect={() => dispatch(sortChildren(null, option.key, true))}
              >
                {option.label}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Header "Sort" button: sorts every folder in the workspace at once. */
function SortAction() {
  const dispatch = useAppDispatch();
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Sort all folders"
              data-testid="explorer-sort-button"
              className="explorer-header__action"
            >
              <IconArrowsSort />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom">Sort all folders</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Sort all folders by</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {SORT_OPTIONS.map((option) => (
          <DropdownMenuItem
            key={option.key}
            data-testid={`explorer-sort-${option.key}-item`}
            onSelect={() => dispatch(sortChildren(null, option.key, true))}
          >
            {option.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function HeaderAction({
  label,
  onClick,
  children,
  testId,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
  testId?: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={label}
          data-testid={testId}
          onClick={onClick}
          className="explorer-header__action"
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

/** The filter left no row: say so, and offer to clear it. */
function NoMatches({ query, onClear }: { query: string; onClear: () => void }) {
  const q = query.trim();
  return (
    <div
      className="explorer-no-matches"
      data-testid="explorer-no-matches-message"
    >
      <p className="explorer-no-matches__title">
        {q ? <>No file names match “{q}”</> : "No files of these types"}
      </p>
      <p className="explorer-no-matches__text">
        {q
          ? "Try fewer letters, a / to match folders too, or search inside files."
          : "Pick other types in the filter menu."}
      </p>
      <Button
        size="xs"
        variant="outline"
        data-testid="explorer-no-matches-clear-button"
        onClick={onClear}
      >
        Clear filter
      </Button>
    </div>
  );
}

function EmptyState({
  onNewFile,
  onNewFolder,
  onImport,
}: {
  onNewFile: () => void;
  onNewFolder: () => void;
  onImport: () => void;
}) {
  const actions = [
    {
      label: "New note",
      sub: "Markdown — the main editor",
      tone: "var(--app-accent)",
      Icon: IconFilePlus,
      onClick: onNewFile,
    },
    {
      label: "New folder",
      sub: "Group notes and documents",
      tone: "var(--app-warn)",
      Icon: IconFolderPlus,
      onClick: onNewFolder,
    },
    {
      label: "Import files",
      sub: "PDF, Word, Excel, CSV, Schema, Markdown",
      tone: "var(--app-success)",
      Icon: IconUpload,
      onClick: onImport,
    },
  ];

  return (
    <div data-testid="explorer-empty" className="flex flex-col gap-4 px-3 py-6">
      <div className="flex flex-col items-center gap-1.5 text-center">
        <span
          aria-hidden
          className="tint-current text-app-accent mb-1 flex size-10 items-center justify-center rounded-lg border"
        >
          <IconNotebook className="size-5" />
        </span>
        <p className="font-title text-app-bright text-[12px] font-semibold">
          Your workspace is empty
        </p>
        <p className={ui.help}>
          Start writing, organise with folders, or bring in files you already
          have.
        </p>
      </div>

      <div className="divide-app-border border-app-border flex flex-col divide-y overflow-hidden rounded-md border">
        {actions.map(({ label, sub, tone, Icon, onClick }) => (
          <button
            key={label}
            type="button"
            onClick={onClick}
            className={ui.actionCard}
            style={{ color: tone }}
          >
            <span className={ui.actionCardIcon}>
              <Icon className="size-4" />
            </span>
            <span className="min-w-0 text-left">
              <span className={ui.actionCardTitle}>{label}</span>
              <span className={ui.actionCardSub}>{sub}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="border-app-border-mid font-description text-app-dim flex items-center justify-center gap-1.5 rounded-md border border-dashed px-3 py-3 text-[11px]">
        <IconDragDrop aria-hidden className="size-4 shrink-0" />
        Or drop files anywhere in this panel
      </div>
    </div>
  );
}
