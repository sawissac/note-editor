import {
  IconChevronRight,
  IconClock,
  IconFolder,
  IconLayoutGrid,
  IconSearch,
} from "@tabler/icons-react";
import { formatDistanceToNowStrict } from "date-fns";
import {
  AnimatePresence,
  m,
  useReducedMotion,
  type Variants,
} from "motion/react";
import * as React from "react";

import { BentoLogo } from "@/components/bento-logo";
import { HomePreview } from "@/features/home/HomePreview";
import { ModeSwitch } from "@/features/home/ModeSwitch";
import { cn } from "@/lib/cn";
import { FileIcon, FolderIcon } from "@/lib/file-icons";
import {
  DURATION,
  EASE_ACCELERATE,
  EASE_STANDARD,
  glide,
  quick,
} from "@/lib/motion";
import { pruneSnapshots } from "@/lib/snapshots";
import { useAppSelector, useAppStore } from "@/store";
import type { FsNode } from "@/store/fs-slice";
import { collator, getPath, selectChildrenMap } from "@/store/selectors";

export type HomeViewMode = "recent" | "folders";

/** Remembered while the app runs, so Home reopens where it was left. */
const memory: { mode: HomeViewMode; folderId: string | null } = {
  mode: "recent",
  folderId: null,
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
  | { type: "file"; node: FsNode };

/**
 * Home mode: every file as a card with a snapshot of how it looks in its
 * editor, like a design tool's file browser. "Recent" lists every file,
 * last edited first; "Folders" walks the tree. Typing filters across the
 * whole workspace. Picking a card opens the file and zooms back into the
 * editor from that card (see `App`); Esc returns to the editor as it was.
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
  const store = useAppStore();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const children = useAppSelector(selectChildrenMap);
  const activeId = useAppSelector((s) => s.tabs.activeId);
  const reduce = useReducedMotion();

  const [mode, setModeState] = React.useState(memory.mode);
  const [folderId, setFolderState] = React.useState<string | null>(() =>
    memory.folderId && nodes[memory.folderId] ? memory.folderId : null,
  );
  const [direction, setDirection] = React.useState(1);
  const [query, setQuery] = React.useState("");
  const [limit, setLimit] = React.useState(PAGE);
  const searchRef = React.useRef<HTMLInputElement>(null);

  const setMode = (next: HomeViewMode) => {
    memory.mode = next;
    setDirection(next === "folders" ? 1 : -1);
    setLimit(PAGE);
    setModeState(next);
  };
  const goTo = (id: string | null) => {
    const depth = (x: string | null) => (x ? getPath(nodes, x).length : 0);
    setDirection(depth(id) >= depth(folderId) ? 1 : -1);
    memory.folderId = id;
    setLimit(PAGE);
    setFolderState(id);
  };
  // The folder being shown was deleted: back to the top.
  if (folderId && !nodes[folderId]) goTo(null);

  // Esc: clear the search first, then leave Home. Dialogs on top (quick
  // open, confirmations) handle their own Esc.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) {
        return;
      }
      e.preventDefault();
      if (searchRef.current?.value) setQuery("");
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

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

  const q = query.trim().toLowerCase();
  const items = React.useMemo<Item[]>(() => {
    const all = Object.values(nodes);
    const byRecent = (a: FsNode, b: FsNode) => b.updatedAt - a.updatedAt;
    if (q) {
      return all
        .filter((n) => n.type === "file" && n.name.toLowerCase().includes(q))
        .sort(byRecent)
        .map((node) => ({ type: "file", node }));
    }
    if (mode === "recent") {
      return all
        .filter((n) => n.type === "file")
        .sort(byRecent)
        .map((node) => ({ type: "file", node }));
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
      return out.sort(byRecent);
    };
    const folders = here
      .filter((n) => n.type === "folder")
      .sort((a, b) => collator.compare(a.name, b.name))
      .map<Item>((node) => {
        const files = filesUnder(node.id);
        return {
          type: "folder",
          node,
          files: files.slice(0, 4),
          count: (children.get(node.id) ?? []).length,
        };
      });
    const files = here
      .filter((n) => n.type === "file")
      .sort(byRecent)
      .map<Item>((node) => ({ type: "file", node }));
    return [...folders, ...files];
  }, [nodes, children, q, mode, folderId]);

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

  return (
    <div className="home-view__body">
      <header className="home-view__bar">
        <div className="home-view__brand">
          <BentoLogo className="home-view__logo" />
          <div className="home-view__heading">
            <h1 className="home-view__title">Home</h1>
            <p className="home-view__subtitle">
              {fileCount === 1 ? "1 file" : `${fileCount} files`}
            </p>
          </div>
        </div>

        <HomeTabs value={mode} onChange={setMode} />

        <label className="home-view__search">
          <IconSearch aria-hidden className="home-view__search-icon" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE);
            }}
            placeholder="Find a file"
            aria-label="Find a file"
            spellCheck={false}
            data-testid="home-view-search-input"
            className="home-view__search-input"
          />
        </label>

        <ModeSwitch testId="home-view-mode-switch" labels />
      </header>

      <div className="home-view__scroll">
        <AnimatePresence mode="wait" initial={false}>
          {mode === "folders" && !q ? (
            <m.nav
              key="crumbs"
              aria-label="Folder"
              className="home-view__crumbs"
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0, transition: quick }}
              exit={{ opacity: 0, transition: { duration: DURATION.instant } }}
            >
              <CrumbButton id={null} current={!folderId} onGo={goTo}>
                <IconLayoutGrid aria-hidden className="home-view__crumb-icon" />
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
              exit={{ opacity: 0, transition: { duration: DURATION.instant } }}
            >
              {q ? (
                <>
                  <IconSearch aria-hidden className="home-view__crumb-icon" />
                  {items.length === 1 ? "1 match" : `${items.length} matches`}
                </>
              ) : (
                <>
                  <IconClock aria-hidden className="home-view__crumb-icon" />
                  Recently edited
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
            {shown.length ? (
              <div
                role="list"
                aria-label="Files"
                className="home-view__grid"
                data-testid="home-view-grid-list"
              >
                <AnimatePresence mode="popLayout">
                  {shown.map((item, index) => (
                    <m.div
                      key={item.node.id}
                      role="listitem"
                      layout="position"
                      custom={{ index, stagger }}
                      variants={CARD_VARIANTS}
                      initial="hidden"
                      animate="shown"
                      exit="gone"
                      transition={{ layout: glide }}
                      className="home-view__cell"
                    >
                      {item.type === "folder" ? (
                        <FolderCard
                          node={item.node}
                          files={item.files}
                          count={item.count}
                          onGo={goTo}
                        />
                      ) : (
                        <FileCard
                          node={item.node}
                          path={getPath(nodes, item.node.id)}
                          active={item.node.id === activeId}
                          showPath={!!q}
                          onOpen={onOpen}
                        />
                      )}
                    </m.div>
                  ))}
                </AnimatePresence>
              </div>
            ) : (
              <p
                className="home-view__empty"
                data-testid="home-view-empty-message"
              >
                {q
                  ? `No file name contains “${query.trim()}”.`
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
      </div>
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
    ["recent", "Recent", IconClock],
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
  onOpen,
}: {
  node: FsNode;
  path: string[];
  active: boolean;
  /** Search results: say which folder each match lives in. */
  showPath: boolean;
  onOpen: (id: string, from: HTMLElement) => void;
}) {
  const folder = path.slice(0, -1).join(" / ");
  return (
    <button
      type="button"
      className={cn("home-card", active && "home-card--active")}
      onClick={(e) => onOpen(node.id, e.currentTarget)}
      title={path.join(" / ")}
      data-testid={`home-card-${node.id}`}
    >
      <span className="home-card__preview">
        <HomePreview id={node.id} name={node.name} updatedAt={node.updatedAt} />
      </span>
      <span className="home-card__meta">
        <span className="home-card__icon">
          <FileIcon name={node.name} />
        </span>
        <span className="home-card__text">
          <span className="home-card__name">{node.name}</span>
          <span className="home-card__detail">
            {showPath && folder ? `${folder} · ` : ""}
            {edited(node.updatedAt)}
          </span>
        </span>
      </span>
    </button>
  );
}

function FolderCard({
  node,
  files,
  count,
  onGo,
}: {
  node: FsNode;
  files: FsNode[];
  count: number;
  onGo: (id: string) => void;
}) {
  return (
    <button
      type="button"
      className="home-card home-card--folder"
      onClick={() => onGo(node.id)}
      data-testid={`home-card-${node.id}`}
    >
      <span
        className={cn(
          "home-card__preview",
          "home-card__preview--mosaic",
          files.length === 1 && "home-card__preview--single",
        )}
      >
        {files.length ? (
          files.map((file) => (
            <HomePreview
              key={file.id}
              id={file.id}
              name={file.name}
              updatedAt={file.updatedAt}
              small
            />
          ))
        ) : (
          <span className="home-card__empty-folder">
            <IconFolder aria-hidden className="home-card__folder-glyph" />
          </span>
        )}
      </span>
      <span className="home-card__meta">
        <span className="home-card__icon">
          <FolderIcon open={false} />
        </span>
        <span className="home-card__text">
          <span className="home-card__name">{node.name}</span>
          <span className="home-card__detail">
            {count === 1 ? "1 item" : `${count} items`}
          </span>
        </span>
      </span>
    </button>
  );
}
