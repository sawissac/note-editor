import {
  closestCenter,
  DndContext,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  rectSortingStrategy,
  SortableContext,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  IconChevronRight,
  IconArrowsSort,
  IconClock,
  IconDots,
  IconFilePlus,
  IconFolder,
  IconFolderPlus,
  IconLayoutGrid,
  IconSearch,
  IconUpload,
} from "@tabler/icons-react";
import { formatDistanceToNowStrict } from "date-fns";
import {
  AnimatePresence,
  m,
  useReducedMotion,
  type Variants,
} from "motion/react";
import * as React from "react";

import { CardStack } from "@/components/craft/card-stack";
import { GooeyPlus } from "@/components/craft/gooey-plus";
import { NumberPop } from "@/components/craft/number-pop";
import { BentoLogo } from "@/components/bento-logo";
import { preloadOnHover } from "@/features/editors/preload-on-hover";
import { ExplorerSearch } from "@/features/explorer/ExplorerSearch";
import { NameInput } from "@/features/explorer/NameInput";
import { HOME_SORT_OPTIONS, type HomeSortKey } from "@/features/home/home-sort";
import { HomePreview } from "@/features/home/HomePreview";
import { MoveDialog } from "@/features/home/MoveDialog";
import { hasTags } from "@/features/explorer/tree-filter";
import { HomeToolbar } from "@/features/home/HomeToolbar";
import { ModeSwitch } from "@/features/home/ModeSwitch";
import { useContentSearch } from "@/features/workspace/use-content-search";
import {
  HomeCardMenu,
  type HomeCardActions,
  useCardKeys,
} from "@/features/home/HomeCardMenu";
import { ContextMenu, ContextMenuTrigger } from "@/components/ui/context-menu";
import { cn } from "@/lib/cn";
import { TOUCH_HOLD_MS, TOUCH_TOLERANCE_PX } from "@/lib/dnd-sensors";
import { FileIcon, FolderIcon } from "@/lib/file-icons";
import {
  extensionOf,
  kindOf,
  suggestFileNames,
  suggestRenameNames,
} from "@/lib/file-types";
import { fuzzyMatch } from "@/lib/fuzzy";
import {
  DURATION,
  EASE_ACCELERATE,
  EASE_STANDARD,
  glide,
  quick,
} from "@/lib/motion";
import { pruneSnapshots } from "@/lib/snapshots";
import {
  commitRename,
  createAtPath,
  openFile,
  validateName,
  planCreate,
  reorderNodes,
  type SortKey,
} from "@/store/actions";
import { useAppDispatch, useAppSelector, useAppStore } from "@/store";
import { type FsNode, fsActions, type NodeType } from "@/store/fs-slice";
import {
  collator,
  getPath,
  selectChildrenMap,
  useDisabledKinds,
} from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";

export type HomeViewMode = "recent" | "folders";

/** Card order for each "Sort cards by" choice ("custom" = tree order). */
const COMPARE: Record<SortKey, (a: FsNode, b: FsNode) => number> = {
  name: (a, b) => collator.compare(a.name, b.name),
  "name-desc": (a, b) => collator.compare(b.name, a.name),
  modified: (a, b) => b.updatedAt - a.updatedAt,
  created: (a, b) => b.createdAt - a.createdAt,
  type: (a, b) =>
    collator.compare(extensionOf(a.name), extensionOf(b.name)) ||
    collator.compare(a.name, b.name),
};

/** Cards rendered at once before "Show more". */
const PAGE = 120;

/** Grid swap when moving between folders: a short slide in the direction. */
const GRID_VARIANTS: Variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 28 }),
  center: {
    opacity: 1,
    x: 0,
    transition: { duration: DURATION.slow, ease: EASE_STANDARD },
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir * -20,
    transition: { duration: DURATION.fast, ease: EASE_ACCELERATE },
  }),
};

/**
 * Cards rise in one after another while the grid first appears; cards a
 * filter brings back later just fade in place (`stagger` = false).
 */
const CARD_VARIANTS: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.97 },
  shown: ({ index, stagger }: { index: number; stagger: boolean }) => ({
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.42,
      ease: [0.16, 1, 0.3, 1],
      delay: stagger ? 0.06 + Math.min(index, 18) * 0.028 : 0,
    },
  }),
  gone: {
    opacity: 0,
    scale: 0.96,
    transition: { duration: DURATION.fast, ease: EASE_ACCELERATE },
  },
};

type Item =
  | { type: "folder"; node: FsNode; files: FsNode[]; count: number }
  | { type: "file"; node: FsNode; matches?: number };

/**
 * Home mode: every file as a card with a snapshot of how it looks in its
 * editor, like a design tool's file browser. "Recent" lists every file,
 * last edited first; "Folders" walks the tree. Typing filters across the
 * whole workspace. A click highlights a card, a double click (or Enter) opens the file
 * and zooms back into the editor from that card (see `App`); right click or
 * ⋯ gives the explorer's actions (rename, delete, duplicate, …); Esc returns to the editor as it was.
 *
 * Uses BEM blocks `home-view`, `home-card` and `home-tabs`
 * (`src/styles/home-view.css`).
 *
 * @param props.onOpen - A file card was picked; `from` is the card, for the
 *   zoom's origin.
 * @param props.onClose - Leave Home without opening anything.
 *
 * Test ids: `home-view`, `home-view-search-input`, `home-view-mode-switch-{explorer,home}-button`,
 * `home-view-recent-button`, `home-view-folders-button`,
 * `home-view-crumb-button-<id|root>`, `home-view-grid-list`,
 * `home-card-<id>`, `home-view-more-button`, `home-view-empty-message`.
 */
export function HomeView({
  onOpen,
  onClose,
}: {
  onOpen: (id: string, from: HTMLElement) => void;
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const children = useAppSelector(selectChildrenMap);
  const activeId = useAppSelector((s) => s.tabs.activeId);
  const renamingId = useAppSelector((s) =>
    s.fs.draft?.mode === "rename" ? s.fs.draft.id : null,
  );
  // One filter for both modes: what is typed here also filters the tree.
  const search = useAppSelector((s) => s.ui.explorerSearch);
  const fileTags = useAppSelector((s) => s.meta.fileTags);
  // The Trash toast shares the bottom-right corner with the "+" button.
  const trashToastUp = useAppSelector((s) => s.ui.trashToast !== null);
  const reduce = useReducedMotion();

  // Saved with the workspace (ui.homeView): a reload reopens Home as left.
  const saved = store.getState().ui.homeView;
  const [mode, setModeState] = React.useState<HomeViewMode>(saved.mode);
  const [folderId, setFolderState] = React.useState<string | null>(() =>
    saved.folderId && nodes[saved.folderId] ? saved.folderId : null,
  );
  const [sort, setSortState] = React.useState<HomeSortKey>(saved.sort);
  // A card drag (Folders view) is under way or just ended: cards skip their
  // layout glide meanwhile, since dnd-kit already moves them.
  const [sorting, setSorting] = React.useState(false);
  // Card whose "Move to…" folder picker is open.
  const [movingId, setMovingId] = React.useState<string | null>(null);
  const sortingRef = React.useRef(false);
  const [direction, setDirection] = React.useState(1);
  const [limit, setLimit] = React.useState(PAGE);
  const [draft, setDraft] = React.useState<NodeType | null>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);

  const setMode = (next: HomeViewMode) => {
    dispatch(uiActions.homeViewSet({ mode: next }));
    setDirection(next === "folders" ? 1 : -1);
    setLimit(PAGE);
    setModeState(next);
  };
  const setSort = (next: HomeSortKey) => {
    dispatch(uiActions.homeViewSet({ sort: next }));
    setSortState(next);
  };
  const goTo = (id: string | null) => {
    const depth = (x: string | null) => (x ? getPath(nodes, x).length : 0);
    setDirection(depth(id) >= depth(folderId) ? 1 : -1);
    dispatch(uiActions.homeViewSet({ folderId: id }));
    setLimit(PAGE);
    setDraft(null);
    setFolderState(id);
  };
  // The folder being shown was deleted: back to the top.
  if (folderId && !nodes[folderId]) goTo(null);

  // Esc: clear the filter first, then leave Home. Fields (the filter, a
  // new item's name) and dialogs on top handle their own Esc.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      // Esc during a card drag cancels the drag (dnd-kit), nothing more.
      if (sortingRef.current) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) {
        return;
      }
      e.preventDefault();
      if (store.getState().ui.explorerSearch.query) {
        dispatch(uiActions.explorerSearchSet({ query: "" }));
      } else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, store, dispatch]);

  // A rename left open when Home closes would reappear in the tree.
  React.useEffect(
    () => () => {
      if (store.getState().fs.draft?.mode === "rename") {
        dispatch(fsActions.draftCancelled());
      }
    },
    [store, dispatch],
  );

  // Snapshots of files that are gone (and not waiting in the trash).
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      const state = store.getState();
      const keep = new Set(Object.keys(state.fs.nodes));
      for (const entry of state.trash.entries) {
        for (const node of entry.nodes) keep.add(node.id);
      }
      void pruneSnapshots(keep);
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [store]);

  const query = React.useDeferredValue(search.query.trim());
  const content = search.mode === "content";
  const { hits, busy } = useContentSearch(nodes, query, content);
  const q = query.toLowerCase();

  const items = React.useMemo<Item[]>(() => {
    const kinds = new Set(search.kinds);
    let compare: (a: FsNode, b: FsNode) => number;
    if (sort === "custom") {
      // Position in the tree (depth first, manual order), as the explorer
      // shows it.
      const rank = new Map<string, number>();
      const walk = (parent: string) => {
        for (const child of children.get(parent) ?? []) {
          rank.set(child.id, rank.size);
          if (child.type === "folder") walk(child.id);
        }
      };
      walk("");
      compare = (a, b) => (rank.get(a.id) ?? 0) - (rank.get(b.id) ?? 0);
    } else compare = COMPARE[sort];
    const keepKind = (n: FsNode) =>
      (!kinds.size || kinds.has(kindOf(n.name))) &&
      (!search.tags.length || hasTags(fileTags[n.id], search.tags));
    const files = (list: FsNode[]) =>
      list.filter((n) => n.type === "file" && keepKind(n)).sort(compare);

    if (q && content) {
      const counts = new Map<string, number>();
      for (const hit of hits) {
        counts.set(hit.fileId, (counts.get(hit.fileId) ?? 0) + 1);
      }
      return files(Object.values(nodes).filter((n) => counts.has(n.id))).map(
        (node) => ({ type: "file", node, matches: counts.get(node.id) }),
      );
    }
    if (q) {
      // Like the tree: letters in order on the name; with a `/`, the path.
      const byPath = q.includes("/");
      return files(
        Object.values(nodes).filter((n) =>
          byPath
            ? fuzzyMatch(q, getPath(nodes, n.id).join("/"), { strict: true })
            : fuzzyMatch(q, n.name),
        ),
      ).map((node) => ({ type: "file", node }));
    }
    if (mode === "recent") {
      return files(Object.values(nodes)).map((node) => ({
        type: "file",
        node,
      }));
    }
    const here = children.get(folderId ?? "") ?? [];
    const filesUnder = (id: string) => {
      const out: FsNode[] = [];
      const walk = (parent: string) => {
        for (const child of children.get(parent) ?? []) {
          if (child.type === "file") out.push(child);
          else walk(child.id);
        }
      };
      walk(id);
      return files(out);
    };
    const folderItem = (node: FsNode): Item[] => {
      const inside = filesUnder(node.id);
      // A type filter hides folders with nothing of that type inside.
      if (kinds.size && !inside.length) return [];
      const count = (children.get(node.id) ?? []).length;
      return [{ type: "folder", node, files: inside.slice(0, 4), count }];
    };
    if (sort === "custom") {
      // The folder's own order, files and folders mixed, as dragged.
      return here.flatMap<Item>((node) =>
        node.type === "folder"
          ? folderItem(node)
          : keepKind(node)
            ? [{ type: "file", node }]
            : [],
      );
    }
    const folders = here
      .filter((n) => n.type === "folder")
      .sort(compare)
      .flatMap(folderItem);
    return [
      ...folders,
      ...files(here).map<Item>((node) => ({ type: "file", node })),
    ];
  }, [
    nodes,
    children,
    q,
    content,
    hits,
    search.kinds,
    search.tags,
    fileTags,
    sort,
    mode,
    folderId,
  ]);

  const shown = items.slice(0, limit);
  const gridKey = q
    ? "search"
    : mode === "recent"
      ? "recent"
      : (folderId ?? "root");

  // Stagger only while a grid first appears, not on later filter changes.
  const [staggerKey, setStaggerKey] = React.useState(gridKey);
  const [stagger, setStagger] = React.useState(true);
  if (staggerKey !== gridKey) {
    setStaggerKey(gridKey);
    setStagger(true);
  }
  React.useEffect(() => {
    const timer = window.setTimeout(() => setStagger(false), 900);
    return () => window.clearTimeout(timer);
  }, [staggerKey]);

  const crumbs = folderId ? getAncestry(nodes, folderId) : [];
  const fileCount = React.useMemo(
    () => Object.values(nodes).filter((n) => n.type === "file").length,
    [nodes],
  );

  // New items go to the folder on screen (Folders), else the top level.
  const createIn = mode === "folders" && !q ? folderId : null;
  const startCreate = (type: NodeType) => {
    if (search.query) dispatch(uiActions.explorerSearchSet({ query: "" }));
    setDraft(type);
  };
  const commitCreate = (value: string) => {
    if (!draft) return false;
    const plan = planCreate(nodes, createIn, value, draft);
    if (plan.error) return false;
    setDraft(null);
    if (plan.existingId) {
      // Already there: go to it instead.
      if (draft === "file") {
        dispatch(uiActions.sidebarSet(false));
        dispatch(openFile(plan.existingId));
        dispatch(uiActions.homeSet(false));
      } else {
        if (mode !== "folders") setMode("folders");
        goTo(plan.existingId);
      }
      return true;
    }
    // A new file opens in its editor (and Home steps aside); a new folder
    // shows up among the cards.
    const node = dispatch(createAtPath(createIn, value, draft));
    if (node?.type === "folder" && mode !== "folders") setMode("folders");
    return !!node;
  };

  // Cards can be dragged into a new order in Folders, when nothing else is
  // going on (no filter, no name being typed).
  const canSort = mode === "folders" && !q && !draft && !renamingId;
  const sortIds = React.useMemo(
    () => shown.map((item) => item.node.id),
    [shown],
  );
  const sensors = useSensors(
    // A few px of travel first, so clicks and double clicks still work;
    // on a finger, press and hold so a swipe still scrolls.
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: {
        delay: TOUCH_HOLD_MS,
        tolerance: TOUCH_TOLERANCE_PX,
      },
    }),
  );

  /**
   * Puts `id` where `overId` is, in the folder on screen. When the cards
   * were sorted some other way, what is on screen becomes the manual order
   * first, and Home switches to "Custom".
   */
  const reorder = (id: string, overId: string) => {
    const ids = items.map((item) => item.node.id);
    const from = ids.indexOf(id);
    const to = ids.indexOf(overId);
    if (from < 0 || to < 0 || from === to) return;
    if (sort !== "custom") {
      const onScreen = new Set(ids);
      const hidden = (children.get(folderId ?? "") ?? [])
        .filter((n) => !onScreen.has(n.id))
        .map((n) => n.id);
      dispatch(fsActions.childrenOrdered([...ids, ...hidden]));
      setSort("custom");
    }
    dispatch(reorderNodes([id], overId, from < to ? "after" : "before"));
  };

  const endSorting = () => {
    // Let the drop render without the layout glide, then turn it back on.
    requestAnimationFrame(() => {
      sortingRef.current = false;
      setSorting(false);
    });
  };
  const onDragStart = ({ active }: DragStartEvent) => {
    sortingRef.current = true;
    setSorting(true);
    dispatch(fsActions.selected(String(active.id)));
  };
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (over) reorder(String(active.id), String(over.id));
    endSorting();
  };

  // What a card's menu (and keys) can ask of Home.
  const cardActions: HomeCardActions = {
    open: (node, from) => {
      if (node.type === "folder") {
        if (mode !== "folders") setMode("folders");
        goTo(node.id);
      } else if (from) onOpen(node.id, from);
    },
    create: (target, type) => {
      if (search.query) dispatch(uiActions.explorerSearchSet({ query: "" }));
      if (mode !== "folders") setMode("folders");
      goTo(target);
      setDraft(type);
    },
    move: (node) => setMovingId(node.id),
    sort,
    onSort: setSort,
    shift: canSort
      ? (node, delta) => {
          const at = items.findIndex((item) => item.node.id === node.id);
          const other = items[at + delta];
          if (at < 0 || !other) return;
          reorder(node.id, other.node.id);
          // React may move the card's element, which drops focus.
          requestAnimationFrame(() =>
            document
              .querySelector<HTMLElement>(`[data-home-card="${node.id}"]`)
              ?.focus(),
          );
        }
      : undefined,
  };

  const sortLabel =
    sort === "custom"
      ? "Custom order"
      : (HOME_SORT_OPTIONS.find((o) => o.key === sort)?.label ?? "");

  return (
    <div className="home-view__body">
      <header className="home-view__bar">
        <div className="home-view__brand">
          <BentoLogo className="home-view__logo" />
          <div className="home-view__heading">
            <h1 className="home-view__title">Home</h1>
            <p className="home-view__subtitle">
              <NumberPop value={fileCount} />{" "}
              {fileCount === 1 ? "file" : "files"}
            </p>
          </div>
        </div>

        <HomeTabs value={mode} onChange={setMode} />

        <div className="home-view__filter">
          <ExplorerSearch
            inline
            inputRef={searchRef}
            onSubmit={() => {
              const first = shown.find((item) => item.type === "file");
              if (!first) return;
              const card = document.querySelector<HTMLElement>(
                `[data-home-card="${first.node.id}"]`,
              );
              if (card) onOpen(first.node.id, card);
            }}
            onLeave={() => searchRef.current?.blur()}
          />
        </div>

        <div className="home-view__tools">
          <HomeToolbar
            folderId={createIn}
            sort={sort}
            onSort={setSort}
            onCreate={startCreate}
          />
          <ModeSwitch testId="home-view-mode-switch" labels />
        </div>
      </header>

      <div
        className="home-view__scroll"
        onClick={(e) => {
          // A click on empty space drops the highlight, like in the tree.
          if (!(e.target as HTMLElement).closest(".home-card")) {
            dispatch(fsActions.selected(null));
          }
        }}
      >
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragCancel={endSorting}
        >
          <AnimatePresence mode="wait" initial={false}>
            {mode === "folders" && !q ? (
              <m.nav
                key="crumbs"
                aria-label="Folder"
                className="home-view__crumbs"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0, transition: quick }}
                exit={{
                  opacity: 0,
                  transition: { duration: DURATION.instant },
                }}
              >
                <CrumbButton id={null} current={!folderId} onGo={goTo}>
                  <IconLayoutGrid
                    aria-hidden
                    className="home-view__crumb-icon"
                  />
                  All folders
                </CrumbButton>
                {crumbs.map((node) => (
                  <React.Fragment key={node.id}>
                    <IconChevronRight
                      aria-hidden
                      className="home-view__crumb-sep"
                    />
                    <CrumbButton
                      id={node.id}
                      current={node.id === folderId}
                      onGo={goTo}
                    >
                      {node.name}
                    </CrumbButton>
                  </React.Fragment>
                ))}
              </m.nav>
            ) : (
              <m.p
                key={q ? "search" : "recent"}
                className="home-view__section"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0, transition: quick }}
                exit={{
                  opacity: 0,
                  transition: { duration: DURATION.instant },
                }}
              >
                {q ? (
                  <>
                    <IconSearch aria-hidden className="home-view__crumb-icon" />
                    {content && busy
                      ? "Searching inside files…"
                      : `${items.length === 1 ? "1 file" : `${items.length} files`} ${
                          content ? "contain" : "match"
                        } “${query}”`}
                  </>
                ) : sort === "modified" ? (
                  <>
                    <IconClock aria-hidden className="home-view__crumb-icon" />
                    Recently edited
                  </>
                ) : (
                  <>
                    <IconArrowsSort
                      aria-hidden
                      className="home-view__crumb-icon"
                    />
                    All files · {sortLabel}
                  </>
                )}
              </m.p>
            )}
          </AnimatePresence>

          <AnimatePresence mode="wait" initial={false} custom={direction}>
            <m.div
              key={gridKey}
              custom={direction}
              variants={reduce ? undefined : GRID_VARIANTS}
              initial="enter"
              animate="center"
              exit="exit"
            >
              {shown.length || draft ? (
                <SortableContext
                  items={sortIds}
                  strategy={rectSortingStrategy}
                  disabled={!canSort}
                >
                  <div
                    role="list"
                    aria-label="Files"
                    className="home-view__grid"
                    data-testid="home-view-grid-list"
                  >
                    <AnimatePresence mode="popLayout">
                      {draft ? (
                        <m.div
                          key="draft"
                          role="listitem"
                          layout="position"
                          custom={{ index: 0, stagger: false }}
                          variants={CARD_VARIANTS}
                          initial="hidden"
                          animate="shown"
                          exit="gone"
                          transition={{ layout: glide }}
                          className="home-view__cell home-view__cell--editing"
                        >
                          <DraftCard
                            type={draft}
                            validate={(v) =>
                              planCreate(nodes, createIn, v, draft).error
                            }
                            onCommit={commitCreate}
                            onCancel={() => setDraft(null)}
                          />
                        </m.div>
                      ) : null}
                      {shown.map((item, index) => (
                        <m.div
                          key={item.node.id}
                          role="listitem"
                          layout="position"
                          // Same value through a drag: no layout glide while
                          // dnd-kit moves the cards (see `sorting`).
                          layoutDependency={sorting ? "sorting" : undefined}
                          custom={{ index, stagger }}
                          variants={CARD_VARIANTS}
                          initial="hidden"
                          animate="shown"
                          exit="gone"
                          transition={{ layout: glide }}
                          className={cn(
                            "home-view__cell",
                            item.node.id === renamingId &&
                              "home-view__cell--editing",
                          )}
                        >
                          <SortableCard id={item.node.id} enabled={canSort}>
                            {item.type === "folder" ? (
                              <FolderCard
                                node={item.node}
                                files={item.files}
                                count={item.count}
                                actions={cardActions}
                              />
                            ) : (
                              <FileCard
                                node={item.node}
                                path={getPath(nodes, item.node.id)}
                                active={item.node.id === activeId}
                                showPath={!!q}
                                matches={item.matches}
                                actions={cardActions}
                              />
                            )}
                          </SortableCard>
                        </m.div>
                      ))}
                    </AnimatePresence>
                  </div>
                </SortableContext>
              ) : (
                <p
                  className="home-view__empty"
                  data-testid="home-view-empty-message"
                >
                  {q
                    ? content
                      ? busy
                        ? "Searching…"
                        : `No file contains “${query}”.`
                      : `No file name matches “${query}”.`
                    : search.kinds.length
                      ? "No files of the picked types here."
                      : fileCount
                        ? "This folder is empty."
                        : "Your workspace is empty — create a file to see it here."}
                </p>
              )}
              {items.length > shown.length ? (
                <button
                  type="button"
                  className="home-view__more"
                  onClick={() => setLimit((n) => n + PAGE)}
                  data-testid="home-view-more-button"
                >
                  Show {Math.min(PAGE, items.length - shown.length)} more
                </button>
              ) : null}
            </m.div>
          </AnimatePresence>
        </DndContext>
      </div>

      {/* Quick create: a gooey "+" in the corner. It steps up out of the
          way while the Trash toast holds that corner. */}
      <m.div
        className="home-view__fab"
        animate={{ y: trashToastUp ? -52 : 0 }}
        transition={glide}
      >
        <GooeyPlus
          label="Create"
          data-testid="home-view-create"
          actions={[
            {
              id: "file",
              label: "New file",
              icon: <IconFilePlus />,
              onSelect: () => startCreate("file"),
            },
            {
              id: "folder",
              label: "New folder",
              icon: <IconFolderPlus />,
              onSelect: () => startCreate("folder"),
            },
            {
              id: "import",
              label: "Import files",
              icon: <IconUpload />,
              onSelect: () => dispatch(uiActions.importOpened(createIn)),
            },
          ]}
        />
      </m.div>

      <MoveDialog
        node={movingId ? nodes[movingId] : undefined}
        onClose={() => setMovingId(null)}
      />
    </div>
  );
}

/**
 * Makes a card draggable to a new place in the grid (Folders view). Only
 * the press handlers go on the wrapper — the card keeps its own button
 * role, focus and keys (Alt+←/→ moves it from the keyboard). Moving to
 * another folder goes through the card menu's "Move to…" instead.
 */
function SortableCard({
  id,
  enabled,
  children,
}: {
  id: string;
  enabled: boolean;
  children: React.ReactNode;
}) {
  const { setNodeRef, listeners, transform, transition, isDragging } =
    useSortable({ id, disabled: !enabled });
  return (
    <div
      ref={setNodeRef}
      {...(enabled ? listeners : undefined)}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "home-view__sortable",
        enabled && "home-view__sortable--enabled",
        isDragging && "home-view__sortable--dragging",
      )}
    >
      {children}
    </div>
  );
}

/** Folder chain from the top down to `id`, `id` included. */
function getAncestry(nodes: Record<string, FsNode>, id: string) {
  const out: FsNode[] = [];
  let at: FsNode | undefined = nodes[id];
  while (at) {
    out.unshift(at);
    at = at.parentId ? nodes[at.parentId] : undefined;
  }
  return out;
}

function CrumbButton({
  id,
  current,
  onGo,
  children,
}: {
  id: string | null;
  current: boolean;
  onGo: (id: string | null) => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className={cn("home-view__crumb", current && "home-view__crumb--current")}
      aria-current={current ? "page" : undefined}
      onClick={() => onGo(id)}
      data-testid={`home-view-crumb-button-${id ?? "root"}`}
    >
      {children}
    </button>
  );
}

/** Recent ⇄ Folders, with a pill that glides to the picked side. */
function HomeTabs({
  value,
  onChange,
}: {
  value: HomeViewMode;
  onChange: (mode: HomeViewMode) => void;
}) {
  const tabs: Array<[HomeViewMode, string, typeof IconClock]> = [
    ["recent", "All files", IconLayoutGrid],
    ["folders", "Folders", IconFolder],
  ];
  return (
    <div role="tablist" aria-label="Show" className="home-tabs">
      {tabs.map(([mode, label, Icon]) => (
        <button
          key={mode}
          type="button"
          role="tab"
          aria-selected={value === mode}
          className={cn(
            "home-tabs__tab",
            value === mode && "home-tabs__tab--selected",
          )}
          onClick={() => onChange(mode)}
          data-testid={`home-view-${mode}-button`}
        >
          {value === mode ? (
            <m.span
              aria-hidden
              layoutId="home-tabs-pill"
              transition={glide}
              className="home-tabs__pill"
            />
          ) : null}
          <Icon aria-hidden className="home-tabs__icon" />
          <span className="home-tabs__label">{label}</span>
        </button>
      ))}
    </div>
  );
}

function edited(at: number) {
  return `Edited ${formatDistanceToNowStrict(at, { addSuffix: true })}`;
}

function FileCard({
  node,
  path,
  active,
  showPath,
  matches,
  actions,
}: {
  node: FsNode;
  path: string[];
  active: boolean;
  /** Search results: say which folder each match lives in. */
  showPath: boolean;
  /** "Search inside files": how many lines matched. */
  matches?: number;
  actions: HomeCardActions;
}) {
  const folder = path.slice(0, -1).join(" / ");
  return (
    <HomeCard
      node={node}
      active={active}
      title={path.join(" / ")}
      actions={actions}
      icon={<FileIcon name={node.name} />}
      detail={
        (showPath && folder ? `${folder} · ` : "") +
        (matches
          ? `${matches} match${matches === 1 ? "" : "es"} inside`
          : edited(node.updatedAt))
      }
      preview={
        <HomePreview id={node.id} name={node.name} updatedAt={node.updatedAt} />
      }
    />
  );
}

function FolderCard({
  node,
  files,
  count,
  actions,
}: {
  node: FsNode;
  files: FsNode[];
  count: number;
  actions: HomeCardActions;
}) {
  return (
    <HomeCard
      node={node}
      actions={actions}
      icon={<FolderIcon open={false} />}
      detail={count === 1 ? "1 item" : `${count} items`}
      previewClassName="home-card__preview--stack"
      preview={
        files.length ? (
          <FolderStack files={files} />
        ) : (
          <span className="home-card__empty-folder">
            <IconFolder aria-hidden className="home-card__folder-glyph" />
          </span>
        )
      }
    />
  );
}

/**
 * A folder's first files as a little pile of pages (up to three), which
 * fans out while its card is hovered or holds keyboard focus (card stack
 * hover).
 */
function FolderStack({ files }: { files: FsNode[] }) {
  const hot = React.useContext(CardHotContext);
  return (
    <CardStack fanned={hot}>
      {files.slice(0, 3).map((file) => (
        <HomePreview
          key={file.id}
          id={file.id}
          name={file.name}
          updatedAt={file.updatedAt}
          small
        />
      ))}
    </CardStack>
  );
}

/** Whether the card around is hovered or focused — for previews that react. */
const CardHotContext = React.createContext(false);

/**
 * One card: a click highlights it, a double click (or Enter) opens the
 * file or steps into the folder; right click or its ⋯ button brings up the
 * explorer's actions; F2 / Del / ⌘D /
 * ⌘⇧C work on the focused card. Rename happens in place, on the card.
 */
function HomeCard({
  node,
  active = false,
  title,
  icon,
  detail,
  preview,
  previewClassName,
  actions,
}: {
  node: FsNode;
  active?: boolean;
  title?: string;
  icon: React.ReactNode;
  detail: string;
  preview: React.ReactNode;
  previewClassName?: string;
  actions: HomeCardActions;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const keys = useCardKeys();
  const dispatch = useAppDispatch();
  const renaming = useAppSelector(
    (s) => s.fs.draft?.mode === "rename" && s.fs.draft.id === node.id,
  );
  // Shared with the explorer: the highlighted card is the tree's selection.
  const selected = useAppSelector((s) => s.fs.selectedId === node.id);
  const select = () => {
    if (!selected) dispatch(fsActions.selected(node.id));
  };
  const isFolder = node.type === "folder";
  // Hovered, or focus inside (keyboard): folder previews fan out.
  const [hot, setHot] = React.useState(false);
  const body = (
    <>
      <span className={cn("home-card__preview", previewClassName)}>
        {preview}
      </span>
      <span className="home-card__meta">
        <span className="home-card__icon">{icon}</span>
        <span className="home-card__text">
          {renaming ? (
            <RenameField node={node} />
          ) : (
            <>
              <span className="home-card__name">{node.name}</span>
              <span className="home-card__detail">{detail}</span>
            </>
          )}
        </span>
      </span>
    </>
  );

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild disabled={renaming}>
        <div
          ref={ref}
          className={cn(
            "home-card",
            isFolder && "home-card--folder",
            active && "home-card--active",
            selected && "home-card--selected",
            renaming && "home-card--renaming",
          )}
          onContextMenu={select}
          onPointerEnter={(e) => {
            if (e.pointerType === "mouse") setHot(true);
          }}
          onPointerLeave={() => setHot(false)}
          onFocus={(e) => {
            if (e.target.matches(":focus-visible")) setHot(true);
          }}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setHot(false);
            }
          }}
        >
          <CardHotContext.Provider value={hot && !renaming}>
            {renaming ? (
              <div className="home-card__open">{body}</div>
            ) : (
              <button
                type="button"
                className="home-card__open"
                {...(isFolder ? null : preloadOnHover(node.name))}
                // Click highlights, double click (or Enter) opens.
                onClick={select}
                onDoubleClick={(e) => actions.open(node, e.currentTarget)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
                    e.preventDefault();
                    actions.open(node, e.currentTarget);
                  } else if (
                    actions.shift &&
                    e.altKey &&
                    (e.key === "ArrowLeft" || e.key === "ArrowRight")
                  ) {
                    e.preventDefault();
                    actions.shift(node, e.key === "ArrowLeft" ? -1 : 1);
                  } else keys(e, node);
                }}
                aria-pressed={selected}
                title={title}
                data-home-card={node.id}
                data-testid={`home-card-${node.id}`}
              >
                {body}
              </button>
            )}
            {renaming ? null : (
              <button
                type="button"
                className="home-card__more"
                aria-label={`More actions for ${node.name}`}
                title="More actions"
                data-testid={`home-card-more-button-${node.id}`}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  ref.current?.dispatchEvent(
                    new MouseEvent("contextmenu", {
                      bubbles: true,
                      clientX: rect.left,
                      clientY: rect.bottom,
                    }),
                  );
                }}
              >
                <IconDots aria-hidden className="home-card__more-icon" />
              </button>
            )}
          </CardHotContext.Provider>
        </div>
      </ContextMenuTrigger>
      <HomeCardMenu node={node} actions={actions} from={() => ref.current} />
    </ContextMenu>
  );
}

/** In-place rename, with the explorer's name completion. */
function RenameField({ node }: { node: FsNode }) {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const isFolder = node.type === "folder";
  const validate = React.useCallback(
    (v: string) => validateName(nodes, node.parentId, v, node.type, node.id),
    [nodes, node.parentId, node.type, node.id],
  );
  const suggest = React.useMemo(
    () => (isFolder ? undefined : suggestRenameNames(node.name)),
    [isFolder, node.name],
  );
  return (
    <NameInput
      data-testid={`home-card-rename-input-${node.id}`}
      action="rename"
      initialValue={node.name}
      placeholder={isFolder ? "New folder name" : "New file name"}
      currentKind={isFolder ? undefined : kindOf(node.name)}
      validate={validate}
      suggest={suggest}
      onCommit={(v) => dispatch(commitRename(v))}
      onCancel={() => dispatch(fsActions.draftCancelled())}
    />
  );
}

/**
 * The card a new file or folder is named on, first in the grid. Enter
 * creates it (a file opens in its editor), Esc or clicking away drops it.
 */
function DraftCard({
  type,
  validate,
  onCommit,
  onCancel,
}: {
  type: NodeType;
  validate: (value: string) => string | null;
  onCommit: (value: string) => boolean;
  onCancel: () => void;
}) {
  const disabledKinds = useDisabledKinds();
  const suggest = React.useCallback(
    (name: string) => suggestFileNames(name, disabledKinds),
    [disabledKinds],
  );
  const isFolder = type === "folder";
  return (
    <div
      className="home-card home-card--draft"
      data-testid="home-view-draft-card"
    >
      <span className="home-card__preview">
        <span className="home-card__empty-folder">
          {isFolder ? (
            <IconFolder aria-hidden className="home-card__folder-glyph" />
          ) : (
            <FileIcon
              name="new.md"
              unsized
              className="home-card__folder-glyph"
            />
          )}
        </span>
      </span>
      <span className="home-card__meta">
        <span className="home-card__icon">
          {isFolder ? <FolderIcon open={false} /> : <FileIcon name="new.md" />}
        </span>
        <span className="home-card__text">
          <NameInput
            data-testid="home-view-draft-input"
            placeholder={
              isFolder ? "Folder name" : "File name (.md by default)"
            }
            validate={validate}
            suggest={isFolder ? undefined : suggest}
            onCommit={onCommit}
            onCancel={onCancel}
          />
        </span>
      </span>
    </div>
  );
}
