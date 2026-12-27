import {
  ResizableGroup,
  ResizableHandle,
  ResizablePanel,
} from "@/components/ui/resizable";
import { EditorArea } from "@/features/editors/EditorArea";
import { usePreloadOpenTabs } from "@/features/editors/preload-on-hover";
import { DeleteDialog } from "@/features/explorer/DeleteDialog";
import { Explorer } from "@/features/explorer/Explorer";
import { TabBar } from "@/features/tabs/TabBar";
import { FileDropOverlay } from "@/features/workspace/FileDropOverlay";
import { QuickOpen } from "@/features/workspace/QuickOpen";
import { StatusBar } from "@/features/workspace/StatusBar";
import { TimerDock } from "@/features/workspace/TimerDock";
import { TrashToast } from "@/features/workspace/TrashToast";
import { useGlobalShortcuts } from "@/features/workspace/global-shortcuts";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";
import {
  lazy,
  Suspense,
  useEffect,
  useLayoutEffect,
  useState,
  type ComponentType,
} from "react";
import { usePanelRef } from "react-resizable-panels";

import {
  DURATION,
  EASE_ACCELERATE,
  slideIn,
  slideOut,
  zoom,
} from "@/lib/motion";
import { openFile } from "@/store/actions";
import { BREAKPOINT, useMediaQuery } from "@/lib/use-media-query";
import { type RootState, useAppDispatch, useAppSelector } from "@/store";
import { selectNothingOpen, selectSidebarVisible } from "@/store/selectors";
import { cn } from "@/lib/cn";
import { uiActions } from "@/store/ui-slice";

// Dialogs only needed on demand: kept out of the boot bundle (dnd-kit,
// react-dropzone, export CSS) and fetched the first time they open.
const ImportDialog = lazy(() =>
  import("@/features/explorer/ImportDialog").then((m) => ({
    default: m.ImportDialog,
  })),
);
const WorkspaceImportDialog = lazy(() =>
  import("@/features/explorer/WorkspaceImportDialog").then((m) => ({
    default: m.WorkspaceImportDialog,
  })),
);
const UnifiedExportDialog = lazy(() =>
  import("@/features/export/UnifiedExportDialog").then((m) => ({
    default: m.UnifiedExportDialog,
  })),
);

// Home mode (and date-fns, the snapshot store) loads the first time it opens.
const HomeView = lazy(() =>
  import("@/features/home/HomeView").then((m) => ({ default: m.HomeView })),
);

const TrashDialog = lazy(() =>
  import("@/features/workspace/TrashDialog").then((m) => ({
    default: m.TrashDialog,
  })),
);
const HistoryDialog = lazy(() =>
  import("@/features/workspace/HistoryDialog").then((m) => ({
    default: m.HistoryDialog,
  })),
);
const WorkspaceHub = lazy(() =>
  import("@/features/workspace-hub/WorkspaceHub").then((m) => ({
    default: m.WorkspaceHub,
  })),
);
const BulkRenameDialog = lazy(() =>
  import("@/features/explorer/BulkRenameDialog").then((m) => ({
    default: m.BulkRenameDialog,
  })),
);
const BulkMoveDialog = lazy(() =>
  import("@/features/explorer/BulkMoveDialog").then((m) => ({
    default: m.BulkMoveDialog,
  })),
);
const TagDialog = lazy(() =>
  import("@/features/explorer/TagDialog").then((m) => ({
    default: m.TagDialog,
  })),
);
const ConvertDialog = lazy(() =>
  import("@/features/workspace/ConvertDialog").then((m) => ({
    default: m.ConvertDialog,
  })),
);
const ShortcutsDialog = lazy(() =>
  import("@/features/workspace/ShortcutsDialog").then((m) => ({
    default: m.ShortcutsDialog,
  })),
);

/**
 * Mounts a lazy dialog once `isOpen` first turns true, then keeps it mounted
 * so its close animation and internal state behave as if it were eager.
 */
function LazyDialog({
  isOpen,
  component: Component,
}: {
  isOpen: (s: RootState) => boolean;
  component: ComponentType;
}) {
  const open = useAppSelector(isOpen);
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  if (!mounted) return null;
  return (
    <Suspense fallback={null}>
      <Component />
    </Suspense>
  );
}

const isImportOpen = (s: RootState) => s.ui.importParentId !== undefined;
const isExportOpen = (s: RootState) => s.ui.unifiedExportOpen;
const isWorkspaceImportOpen = (s: RootState) => s.ui.workspaceImportOpen;
const isTrashOpen = (s: RootState) => s.ui.trashOpen;
const isHistoryOpen = (s: RootState) => s.ui.historyFileId !== null;
const isShortcutsOpen = (s: RootState) => s.ui.shortcutsOpen;
const isHubOpen = (s: RootState) => s.ui.hubSection !== null;
const isBulkRenameOpen = (s: RootState) => s.ui.bulkRenameIds.length > 0;
const isMoveOpen = (s: RootState) => s.ui.moveIds.length > 0;
const isTagOpen = (s: RootState) => s.ui.tagTargetIds.length > 0;
const isConvertOpen = (s: RootState) => s.ui.convertRequest !== null;

const BASE_TITLE = document.title;

/** "<file> · Bento" while a file is open, the SEO title from index.html otherwise. */
function useDocumentTitle() {
  const activeName = useAppSelector((s) =>
    s.tabs.activeId ? s.fs.nodes[s.tabs.activeId]?.name : undefined,
  );
  useEffect(() => {
    document.title = activeName ? `${activeName} · Bento` : BASE_TITLE;
  }, [activeName]);
}

/**
 * The explorer as an overlay drawer, for layouts too narrow to dock it
 * beside the editor (tablet portrait, split view). Tapping the scrim or
 * pressing Escape closes it; so does opening a file (see `App`).
 *
 * Uses BEM block `app-drawer` (`src/styles/app-shell.css`).
 */
function ExplorerDrawer({ open }: { open: boolean }) {
  const dispatch = useAppDispatch();
  const close = () => dispatch(uiActions.sidebarSet(false));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) {
        dispatch(uiActions.sidebarSet(false));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, dispatch]);

  return (
    <AnimatePresence>
      {open ? (
        <div key="drawer" className="app-drawer" data-testid="explorer-drawer">
          <m.button
            type="button"
            aria-label="Close sidebar"
            data-testid="explorer-drawer-scrim"
            className="app-drawer__scrim"
            onClick={close}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: slideIn }}
            exit={{ opacity: 0, transition: slideOut }}
          />
          <m.aside
            aria-label="Explorer"
            className="app-drawer__panel"
            initial={{ x: "-100%" }}
            animate={{ x: 0, transition: slideIn }}
            exit={{ x: "-100%", transition: slideOut }}
          >
            <Explorer />
          </m.aside>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * Narrow layouts: the drawer gets out of the way once a file is picked from
 * it, so the editor is what the user lands on.
 */
function useCloseDrawerOnOpen(compact: boolean) {
  const dispatch = useAppDispatch();
  const activeId = useAppSelector((s) => s.tabs.activeId);
  useEffect(() => {
    if (compact && activeId) dispatch(uiActions.sidebarSet(false));
  }, [compact, activeId, dispatch]);
}

/**
 * Home mode's wiring: where the zoom between Home and the workbench is
 * centred, and the moves that leave Home on their own — a file opened
 * from anywhere (quick open, a link) or a new file being named in the
 * explorer. On narrow layouts the explorer drawer steps aside for Home.
 */
function useHomeMode(compact: boolean) {
  const dispatch = useAppDispatch();
  const homeOpen = useAppSelector((s) => s.ui.homeOpen);
  const activeId = useAppSelector((s) => s.tabs.activeId);
  const drafting = useAppSelector((s) => s.fs.draft?.mode === "create");
  const stageRef = React.useRef<HTMLDivElement>(null);
  // "x y" in px inside the stage; the picked card's centre, else the
  // upper middle of the screen.
  const [origin, setOrigin] = useState("50% 38%");

  // Fetch Home's chunk once the app is idle, so its first opening is as
  // smooth as every later one.
  useEffect(() => {
    const preload = () => void import("@/features/home/HomeView");
    if (typeof window.requestIdleCallback === "function") {
      const handle = window.requestIdleCallback(preload, { timeout: 4000 });
      return () => window.cancelIdleCallback(handle);
    }
    const handle = setTimeout(preload, 2000);
    return () => clearTimeout(handle);
  }, []);

  const lastActive = React.useRef(activeId);
  useEffect(() => {
    if (lastActive.current !== activeId && homeOpen) {
      // Opened from Home (quick open, a new file): straight to the editor,
      // explorer kept away — the tab bar's Home button leads back.
      dispatch(uiActions.sidebarSet(false));
      dispatch(uiActions.homeSet(false));
    }
    lastActive.current = activeId;
  }, [activeId, homeOpen, dispatch]);
  useEffect(() => {
    if (drafting && homeOpen) dispatch(uiActions.homeSet(false));
  }, [drafting, homeOpen, dispatch]);
  useEffect(() => {
    if (homeOpen) {
      setOrigin("50% 38%");
      if (compact) dispatch(uiActions.sidebarSet(false));
    }
  }, [homeOpen, compact, dispatch]);

  const openFrom = (id: string, card: HTMLElement) => {
    const stage = stageRef.current?.getBoundingClientRect();
    const rect = card.getBoundingClientRect();
    if (stage) {
      const x = rect.left + rect.width / 2 - stage.left;
      const y = rect.top + rect.height / 2 - stage.top;
      setOrigin(`${Math.round(x)}px ${Math.round(y)}px`);
    }
    // A file picked in Home opens full width: no explorer beside it.
    dispatch(uiActions.sidebarSet(false));
    dispatch(openFile(id));
    dispatch(uiActions.homeSet(false));
  };
  const close = React.useCallback(
    () => dispatch(uiActions.homeSet(false)),
    [dispatch],
  );
  // The explorer is put away while Home is up. It goes once the workbench
  // has faded out (so nothing reflows on screen) and is back the moment
  // Home closes, sliding in as the editor zooms back.
  // Booting straight into Home: no workbench animation runs, so start away.
  const [explorerAway, setExplorerAway] = useState(homeOpen);
  if (!homeOpen && explorerAway) setExplorerAway(false);
  const onWorkbenchSettled = () => {
    if (homeOpen) setExplorerAway(true);
  };

  return {
    homeOpen,
    explorerAway,
    onWorkbenchSettled,
    origin,
    stageRef,
    openFrom,
    close,
  };
}

/**
 * The library's flex item takes no class of its own; tag it so a slide can
 * ease its flex-grow (`.app-shell__slot`, src/styles/app-shell.css).
 */
function tagSlot(el: HTMLDivElement | null) {
  el?.classList.add("app-shell__slot");
}

/** Docked explorer fading away: holds on while the edge travels, then goes. */
const DOCK_FADE_OUT = { duration: DURATION.slow, ease: EASE_ACCELERATE };

/**
 * The docked explorer opens and shuts by sliding. Its panel stays mounted
 * and collapses to nothing, so there is nothing to build when it opens;
 * while it moves, `app-shell--sliding` eases the panels' flex-grow and the
 * handle's gap (src/styles/app-shell.css), so the editor grows or gives way
 * smoothly instead of snapping. The explorer holds its open `width` the
 * whole way (and while shut), so it slides out from under the editor's
 * edge rather than squeezing. Dragging the sidebar below its minimum puts
 * it away on release, like ⌘\ does.
 */
function useSidebarDock(docked: boolean) {
  const dispatch = useAppDispatch();
  const panelRef = usePanelRef();
  const groupRef = React.useRef<HTMLDivElement>(null);
  const [sliding, setSliding] = useState(false);
  // Open width in px, held while the explorer slides or sits shut.
  const [width, setWidth] = useState<number>();
  // undefined until the docked panel is there: its first state is set, not slid to.
  const shown = React.useRef<boolean | undefined>(undefined);

  // The open width from the layout, not the DOM (which lags mid-slide).
  const openWidth = () => {
    const group = groupRef.current;
    const panel = panelRef.current;
    if (!group || !panel) return undefined;
    const pct = panel.getSize().asPercentage;
    const gap =
      parseFloat(getComputedStyle(group).getPropertyValue("--app-gap")) || 0;
    return pct > 0 ? (pct / 100) * (group.clientWidth - gap) : undefined;
  };

  // Before paint, so an explorer that starts shut never flashes open.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel) {
      shown.current = undefined; // narrow layout: the drawer has it
      return;
    }
    const first = shown.current === undefined;
    shown.current = docked;
    if (docked !== panel.isCollapsed()) return; // already there (or dragged)
    if (docked) {
      panel.expand();
      setWidth(openWidth());
    } else {
      setWidth(openWidth());
      panel.collapse();
    }
    if (!first) setSliding(true);
  }, [docked, panelRef]); // openWidth reads refs only

  useEffect(() => {
    if (!sliding) return;
    const timer = setTimeout(
      () => setSliding(false),
      DURATION.slow * 1000 + 50,
    );
    return () => clearTimeout(timer);
  }, [sliding, docked]);

  // Fires after a drag is released; `shown` (not `docked`) so a collapse
  // this hook made itself is never mistaken for one the user dragged.
  const onLayoutChanged = () => {
    if (shown.current && panelRef.current?.isCollapsed()) {
      dispatch(uiActions.sidebarSet(false));
    }
  };

  return {
    panelRef,
    groupRef,
    onLayoutChanged,
    sliding,
    // Pinned while moving or shut; free to follow the handle once open.
    width: sliding || !docked ? width : undefined,
  };
}

export default function App() {
  const sidebarOpen = useAppSelector(selectSidebarVisible);
  const compact = useMediaQuery(BREAKPOINT.compact);
  useDocumentTitle();
  useGlobalShortcuts();
  usePreloadOpenTabs();
  useCloseDrawerOnOpen(compact);
  const home = useHomeMode(compact);
  const nothingOpen = useAppSelector(selectNothingOpen);
  const docked = sidebarOpen && !compact && !home.explorerAway;
  const dock = useSidebarDock(docked);

  return (
    <div className={cn("app-shell", dock.sliding && "app-shell--sliding")}>
      <div ref={home.stageRef} className="app-shell__stage">
        {/* The workbench stays mounted under Home — editors keep their state
          and scroll, and their snapshots are taken from what is on screen.
          Home pulls the camera back; a picked card zooms back in from it. */}
        <m.div
          className="app-shell__workbench"
          style={{ transformOrigin: home.origin }}
          initial={false}
          animate={
            home.homeOpen
              ? { opacity: 0, scale: 0.94 }
              : { opacity: 1, scale: 1 }
          }
          transition={zoom}
          onAnimationComplete={home.onWorkbenchSettled}
          inert={home.homeOpen || undefined}
          aria-hidden={home.homeOpen || undefined}
        >
          <ResizableGroup
            orientation="horizontal"
            className="min-h-0 flex-1"
            elementRef={dock.groupRef}
            onLayoutChanged={dock.onLayoutChanged}
          >
            {compact ? null : (
              <>
                {/* Mounted while shut, collapsed to nothing: see useSidebarDock. */}
                <ResizablePanel
                  id="sidebar"
                  panelRef={dock.panelRef}
                  elementRef={tagSlot}
                  className="app-shell__dock"
                  defaultSize="22%"
                  minSize={200}
                  maxSize="45%"
                  collapsible
                >
                  <m.div
                    className="app-shell__panel"
                    style={
                      dock.width === undefined
                        ? undefined
                        : { width: dock.width }
                    }
                    initial={false}
                    animate={{ opacity: docked ? 1 : 0 }}
                    transition={docked ? slideIn : DOCK_FADE_OUT}
                    inert={!docked || undefined}
                    aria-hidden={!docked || undefined}
                  >
                    <Explorer />
                  </m.div>
                </ResizablePanel>
                <ResizableHandle
                  className={cn(
                    "app-shell__handle",
                    !docked && "app-shell__handle--collapsed",
                  )}
                  disabled={!docked}
                />
              </>
            )}
            <ResizablePanel id="main" minSize="30%" elementRef={tagSlot}>
              <main
                className={cn(
                  "app-shell__panel app-shell__panel--main",
                  nothingOpen && "app-shell__panel--bare",
                )}
              >
                <TabBar />
                <EditorArea />
              </main>
            </ResizablePanel>
          </ResizableGroup>
        </m.div>
        <AnimatePresence>
          {home.homeOpen ? (
            <m.section
              key="home"
              aria-label="Home"
              data-testid="home-view"
              className="home-view"
              style={{ transformOrigin: home.origin }}
              initial={{ opacity: 0, scale: 1.04 }}
              animate={{ opacity: 1, scale: 1, transition: zoom }}
              exit={{
                opacity: 0,
                scale: 1.08,
                transition: { ...zoom, duration: 0.36 },
              }}
            >
              <Suspense fallback={null}>
                <HomeView onOpen={home.openFrom} onClose={home.close} />
              </Suspense>
            </m.section>
          ) : null}
        </AnimatePresence>
      </div>
      <StatusBar />
      {compact && !home.homeOpen ? <ExplorerDrawer open={sidebarOpen} /> : null}
      <QuickOpen />
      <FileDropOverlay />
      <DeleteDialog />
      <LazyDialog isOpen={isImportOpen} component={ImportDialog} />
      <LazyDialog isOpen={isExportOpen} component={UnifiedExportDialog} />
      <LazyDialog
        isOpen={isWorkspaceImportOpen}
        component={WorkspaceImportDialog}
      />
      <LazyDialog isOpen={isTrashOpen} component={TrashDialog} />
      <LazyDialog isOpen={isHistoryOpen} component={HistoryDialog} />
      <LazyDialog isOpen={isShortcutsOpen} component={ShortcutsDialog} />
      <LazyDialog isOpen={isHubOpen} component={WorkspaceHub} />
      <LazyDialog isOpen={isBulkRenameOpen} component={BulkRenameDialog} />
      <LazyDialog isOpen={isMoveOpen} component={BulkMoveDialog} />
      <LazyDialog isOpen={isTagOpen} component={TagDialog} />
      <LazyDialog isOpen={isConvertOpen} component={ConvertDialog} />
      <TrashToast />
      <TimerDock />
    </div>
  );
}
