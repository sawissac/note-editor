import {
  IconArrowsMove,
  IconChevronDown,
  IconKeyboard,
  IconCode,
  IconDeviceFloppy,
  IconDownload,
  IconSparkles,
  IconEdit,
  IconEye,
  IconFilePlus,
  IconFolderPlus,
  IconHierarchy2,
  IconHistory,
  IconAlertTriangle,
  IconPencil,
  IconRefresh,
  IconSearch,
  IconSelectAll,
  IconTable,
  IconTrash,
  IconLayoutColumns,
  IconLayoutRows,
  IconUpload,
  IconX,
} from "@tabler/icons-react";
import {
  animate,
  AnimatePresence,
  m,
  useAnimate,
  useReducedMotion,
  type Variants,
} from "motion/react";
import * as React from "react";

import { BentoLogo } from "@/components/bento-logo";
import { Kbd } from "@/components/ui/kbd";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import { SkeletonRevealScope } from "@/components/craft/skeleton-reveal";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { useActiveTheme } from "@/lib/use-active-theme";
import { FileIcon } from "@/lib/file-icons";
import { effectiveKeys, formatChord, GLOBAL_SHORTCUTS } from "@/lib/keymap";
import {
  baseNameLength,
  downloadPayload,
  type FileKind,
  isAppFileName,
  isVersioned,
  KIND_LABEL,
  kindOf,
} from "@/lib/file-types";
import {
  DURATION,
  EASE_ACCELERATE,
  EASE_STANDARD,
  enter,
  exit,
  glide,
  quick,
} from "@/lib/motion";
import { downloadFile, storage } from "@/lib/storage";
import * as ui from "@/lib/ui-styles";
import { saveContent } from "@/store/actions";
import { fsActions } from "@/store/fs-slice";
import { useAppDispatch, useAppSelector, useAppStore } from "@/store";
import { getPath, getTargetFolderId } from "@/store/selectors";
import {
  type SplitOrientation,
  type SplitSide,
  type TabMode,
  tabsActions,
} from "@/store/tabs-slice";
import { uiActions } from "@/store/ui-slice";
import { FileBarSlotProvider } from "@/features/editors/file-bar-slot";
import { ScrollRow } from "@/components/scroll-row";
import { AskAiSelection } from "@/features/editors/AskAiSelection";
import { useLastCaret } from "@/features/editors/use-last-caret";
import {
  type AskAiRequest,
  captureInsert,
  openMermaidAi,
} from "@/lib/ask-ai";
import { LazyCodeEditor } from "@/features/editors/LazyCodeEditor";
import { PaneSkeleton } from "@/features/editors/PaneSkeleton";
import { renderPane } from "@/features/editors/pane-registry";
import { KIND_IDS, kindDef } from "@/lib/kind-registry";
import { PaneBarButton } from "@/features/editors/pane-bar-button";
import {
  type PaneProps,
  PaneFocusProvider,
  saveAllOpenEditors,
} from "@/features/editors/pane-context";
import { isChunkLoadError } from "@/lib/chunk-error";
import { SplitDropOverlay } from "@/features/editors/split-drop";
import { DualSearchBar } from "@/features/editors/dual-search/DualSearchBar";
import { SearchablePane } from "@/features/editors/dual-search/pane";
import { RelatedFiles } from "@/features/editors/RelatedFiles";
import { useSnapshotCapture } from "@/features/home/use-snapshot-capture";
import {
  ResizableGroup,
  ResizableHandle,
  ResizablePanel,
} from "@/components/ui/resizable";
import { useGroupRef } from "react-resizable-panels";
import {
  useOpenEditorSave,
  useSaveHandler,
} from "@/features/editors/pane-context";
import {
  useDebouncedSave,
  useFileContent,
} from "@/features/editors/use-file-content";

const AskAiPanel = React.lazy(() => import("@/features/editors/AskAiPanel"));

/** Kinds with both an editor and a viewer (see `modes` in the registry). */
const HAS_MODES: ReadonlySet<FileKind> = new Set(
  KIND_IDS.filter((kind) => kindDef(kind).modes),
);
/**
 * Kinds whose bytes come from the editor on demand (autosaved through
 * `useBinaryAutosave`). They remount per mode and re-read the stored bytes.
 */
const BINARY_EDITORS: ReadonlySet<FileKind> = new Set(["pdf", "docx", "xlsx"]);

function defaultMode(kind: FileKind): TabMode {
  return kindDef(kind).modes ?? "edit";
}

/**
 * The active tab's editor, two editors when split, or a start screen when
 * nothing is open. Dragging a tab or a tree file over it shows where it
 * would land; dropping on an edge splits the editor (see `SplitDropOverlay`).
 *
 * Panes are keyed by file id inside one resizable group, so splitting or
 * unsplitting keeps the editor that stays on screen mounted.
 *
 * Uses BEM block `editor-split` (`src/styles/editor-split.css`).
 */
export function EditorArea() {
  const activeId = useAppSelector((s) => s.tabs.activeId);
  const split = useAppSelector((s) => s.tabs.split);
  const hasActive = useAppSelector(
    (s) => !!activeId && s.fs.nodes[activeId]?.type === "file",
  );

  const target: PaneSpec[] = split
    ? [
        { id: split.start, side: "start" },
        { id: split.end, side: "end" },
      ]
    : hasActive
      ? [{ id: activeId! }]
      : [];
  const motionState = useSplitMotion(target, split?.orientation);
  const { groupRef, rendered, entering, leaving, orientation } = motionState;

  if (!rendered.length) {
    return (
      <div className="editor-split" data-testid="editor-split">
        <StartScreen />
        <SplitDropOverlay currentId={null} />
      </div>
    );
  }

  const twoUp = rendered.length > 1;
  const animating = !!entering || !!leaving;

  return (
    <div
      className="editor-split"
      data-testid="editor-split"
      data-orientation={split?.orientation}
    >
      <ResizableGroup
        groupRef={groupRef}
        orientation={orientation === "column" ? "vertical" : "horizontal"}
        onLayoutChanged={motionState.onLayoutChanged}
      >
        {rendered.map((pane, i) => (
          <React.Fragment key={pane.id}>
            {i > 0 ? <ResizableHandle /> : null}
            <ResizablePanel
              id={panelId(pane.id)}
              // An entering pane starts folded and is animated open.
              defaultSize={pane.id === entering ? "0%" : twoUp ? "50%" : "100%"}
              // Constraints would fight the open / close animation.
              minSize={split && !animating ? "15%" : undefined}
            >
              <EditorPane
                id={pane.id}
                side={pane.side}
                orientation={orientation}
                focused={!split || split.focus === pane.side}
                leaving={pane.id === leaving?.id}
                frozenSize={motionState.frozen[pane.id]}
              />
            </ResizablePanel>
          </React.Fragment>
        ))}
      </ResizableGroup>
      {split ? null : <SplitDropOverlay currentId={activeId} />}
      <DualSearchBar />
    </div>
  );
}

type PaneSpec = { id: string; side?: SplitSide };

const panelId = (fileId: string) => `editor-pane-${fileId}`;

/** Opening a split: the new pane unfolds on the app's standard curve. */
const SPLIT_OPEN = { duration: DURATION.slow, ease: EASE_STANDARD };
/** Closing: shorter and accelerating, like every exit in the app. */
const SPLIT_CLOSE = { duration: DURATION.base, ease: EASE_ACCELERATE };

/**
 * Drives the split's motion on top of the resizable group:
 *
 * - Opening: the new pane mounts at 0% and unfolds to 50% while the other
 *   one gives way.
 * - Closing: the leaving pane stays mounted (inert) and folds to 0%, then
 *   unmounts.
 * - Replacing / swapping a pane's file keeps the divider where the user
 *   left it.
 *
 * The moving pane's content is held at its final (or last) pixel size
 * meanwhile, so it slides into view instead of re-wrapping every frame.
 * Honors reduced motion (sizes jump).
 */
function useSplitMotion(
  target: PaneSpec[],
  orientation: SplitOrientation | undefined,
) {
  const groupRef = useGroupRef();
  const reduce = useReducedMotion();
  const key = target.map((p) => `${p.id}:${p.side ?? ""}`).join("|");

  type Leaving = PaneSpec & { index: number; orientation: SplitOrientation };
  const [state, setState] = React.useState<{
    key: string;
    panes: PaneSpec[];
    orientation: SplitOrientation | undefined;
    entering: string | null;
    leaving: Leaving | null;
  }>({ key, panes: target, orientation, entering: null, leaving: null });

  // Derive enter / leave from the previous panes during render, so the
  // first frame of the new layout already holds the right panels.
  if (state.key !== key || state.orientation !== orientation) {
    const prev = state.panes;
    let entering: string | null = null;
    let leaving: Leaving | null = null;
    if (state.key !== key) {
      if (prev.length === 1 && target.length === 2) {
        const kept = target.some((p) => p.id === prev[0].id);
        if (kept) entering = target.find((p) => p.id !== prev[0].id)!.id;
      } else if (prev.length === 2 && target.length === 1) {
        const gone = prev.find((p) => p.id !== target[0].id);
        if (gone && prev.some((p) => p.id === target[0].id)) {
          leaving = {
            ...gone,
            index: prev.indexOf(gone),
            orientation: state.orientation ?? "row",
          };
        }
      }
    } else {
      entering = state.entering;
      leaving = state.leaving;
    }
    setState({ key, panes: target, orientation, entering, leaving });
  }

  const { entering, leaving } = state;
  const rendered = leaving
    ? [
        ...target.slice(0, leaving.index),
        leaving,
        ...target.slice(leaving.index),
      ]
    : target;

  /** Start pane's share (%) the user last dragged the divider to. */
  const ratio = React.useRef(50);
  const onLayoutChanged = React.useCallback(
    (layout: Record<string, number>, meta?: { isUserInteraction: boolean }) => {
      const start = target.find((p) => p.side === "start");
      if (meta?.isUserInteraction && start && layout[panelId(start.id)]) {
        ratio.current = layout[panelId(start.id)];
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  // Pixel size each moving pane's content is held at (see above).
  const [frozen, setFrozen] = React.useState<
    Record<string, { width?: number; height?: number }>
  >({});

  React.useLayoutEffect(() => {
    const group = groupRef.current;
    const el = document.querySelector<HTMLElement>(
      '[data-testid="editor-split"]',
    );
    if (!group || !el) return;
    const rect = el.getBoundingClientRect();
    const along = (orientation ?? leaving?.orientation) === "column";
    const sizeAt = (percent: number) =>
      along
        ? { height: (rect.height * percent) / 100 }
        : { width: (rect.width * percent) / 100 };

    let frame = 0;
    let stop: (() => void) | undefined;
    /**
     * Panels register with the group after this effect, so wait (a frame
     * or two) until the group knows every id before laying them out.
     */
    const whenRegistered = (ids: string[], run: () => void, tries = 0) => {
      const known = group.getLayout();
      if (ids.every((id) => panelId(id) in known)) run();
      else if (tries < 30) {
        frame = requestAnimationFrame(() =>
          whenRegistered(ids, run, tries + 1),
        );
      }
    };
    /**
     * Mounting an editor (Markdown, Monaco, Office) can block the main
     * thread for a few hundred ms. Starting the animation then would drop
     * its frames and jump to the end, so wait until two frames in a row
     * arrive on time (or ~0.5s passes).
     */
    const whenSettled = (run: () => void) => {
      let last = performance.now();
      let calm = 0;
      const started = last;
      const tick = (now: number) => {
        calm = now - last < 25 ? calm + 1 : 0;
        last = now;
        if (calm >= 2 || now - started > 500) run();
        else frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };
    /** Layout two panels, `a` at `v`%. Never throws mid-animation. */
    const layoutPair = (a: string, b: string, v: number) => {
      try {
        group.setLayout({ [panelId(a)]: v, [panelId(b)]: 100 - v });
      } catch {
        // A panel went away mid-animation; the next render settles it.
      }
    };

    if (entering) {
      const other = target.find((p) => p.id !== entering)!.id;
      ratio.current = 50;
      const done = () => {
        setFrozen({});
        setState((s) => ({ ...s, entering: null }));
      };
      if (!reduce) setFrozen({ [entering]: sizeAt(50) });
      whenRegistered([entering, other], () => {
        if (reduce) {
          layoutPair(entering, other, 50);
          done();
          return;
        }
        layoutPair(entering, other, 0);
        whenSettled(() => {
          const controls = animate(0, 50, {
            ...SPLIT_OPEN,
            onUpdate: (v) => layoutPair(entering, other, v),
            onComplete: done,
          });
          stop = () => controls.stop();
        });
      });
    } else if (leaving) {
      const survivor = target[0].id;
      const done = () => {
        setFrozen({});
        setState((s) => ({ ...s, leaving: null }));
      };
      if (reduce) {
        done();
        return;
      }
      const from = group.getLayout()[panelId(leaving.id)] ?? 50;
      setFrozen({ [leaving.id]: sizeAt(from) });
      whenRegistered([leaving.id, survivor], () => {
        const controls = animate(from, 0, {
          ...SPLIT_CLOSE,
          onUpdate: (v) => layoutPair(leaving.id, survivor, v),
          onComplete: done,
        });
        stop = () => controls.stop();
      });
    } else if (target.length === 2) {
      // Same two slots, new files (replace / swap): keep the divider.
      const [a, b] = target;
      whenRegistered([a.id, b.id], () => layoutPair(a.id, b.id, ratio.current));
    }
    return () => {
      cancelAnimationFrame(frame);
      stop?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, entering, leaving]);

  return {
    groupRef,
    rendered,
    entering,
    leaving,
    orientation: orientation ?? leaving?.orientation,
    frozen,
    onLayoutChanged,
  };
}

/**
 * One editor of the area. In a split, pressing or focusing inside it makes
 * it the focused pane, and it takes drops of its own. Flipping the split
 * (side by side ⇄ stacked) settles each pane in place with a short fade;
 * the focus line slides between panes.
 *
 * `leaving`: folding away after the split closed — shown, but inert.
 * `frozenSize`: pixel size the content is held at while the pane opens or
 * closes, so it slides instead of re-wrapping.
 */
function EditorPane({
  id,
  side,
  orientation,
  focused,
  leaving = false,
  frozenSize,
}: {
  id: string;
  side?: SplitSide;
  orientation?: SplitOrientation;
  focused: boolean;
  leaving?: boolean;
  frozenSize?: { width?: number; height?: number };
}) {
  const dispatch = useAppDispatch();
  const name = useAppSelector((s) => s.fs.nodes[id]?.name);
  const [scope, animatePane] = useAnimate<HTMLDivElement>();
  const reduce = useReducedMotion();
  const lastOrientation = React.useRef(orientation);
  // Flipped side by side ⇄ stacked: the pane is already in its new place;
  // it just settles in (a quick fade and scale), nothing travels across.
  React.useEffect(() => {
    if (lastOrientation.current === orientation) return;
    lastOrientation.current = orientation;
    if (reduce || !scope.current) return;
    void animatePane(
      scope.current,
      { opacity: [0.35, 1], scale: [0.985, 1] },
      { duration: DURATION.base, ease: EASE_STANDARD },
    );
  }, [orientation, reduce, scope, animatePane]);
  if (!name) return null;
  const focus =
    side && !leaving
      ? () => dispatch(tabsActions.paneFocused(side))
      : undefined;
  return (
    <m.div
      ref={scope}
      className={cn(
        "editor-split__pane",
        frozenSize && "editor-split__pane--frozen",
      )}
      style={frozenSize}
      inert={leaving || undefined}
      data-testid={side ? `editor-split-pane-${side}` : undefined}
      onPointerDownCapture={focus}
      onFocusCapture={focus}
    >
      {side && focused && !leaving ? (
        <m.span
          aria-hidden
          layoutId="editor-split-focus"
          // Slides only when focus moves to the other pane — not when the
          // split flips, where it simply settles with its pane.
          layoutDependency={side}
          transition={glide}
          className="editor-split__focus-line"
        />
      ) : null}
      <FilePane
        key={id}
        id={id}
        name={name}
        side={leaving ? undefined : side}
        focused={focused && !leaving}
      />
      {side && !leaving ? (
        <SplitDropOverlay side={side} currentId={id} />
      ) : null}
    </m.div>
  );
}

function FilePane({
  id,
  name,
  side,
  focused,
}: {
  id: string;
  name: string;
  /** Set while the editor is split: which pane this is. */
  side?: SplitSide;
  /** Keys (⌘S, pane shortcuts) go to the focused pane only. */
  focused: boolean;
}) {
  const focusedRef = React.useRef(focused);
  focusedRef.current = focused;
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const store = useAppStore();
  const [askAi, setAskAi] = React.useState<AskAiRequest | null>(null);
  const [askAiError, setAskAiError] = React.useState<string | null>(null);
  const lastCaret = useLastCaret(bodyRef);

  /**
   * Ask AI about the whole file (toolbar button). The answer can go back in
   * at the cursor ("Insert"): the editor's own inserter (code editors, the
   * Markdown note), else the last caret in a text box of the pane. Taken
   * now, before focus and the cursor move on.
   */
  const askAboutFile = async () => {
    setAskAiError(null);
    const body = bodyRef.current;
    const insert = body ? (captureInsert(body) ?? lastCaret()) : undefined;
    try {
      await Promise.resolve(save()).catch(() => undefined);
      const [{ fileAsText }, content] = await Promise.all([
        import("@/lib/data-convert"),
        storage.getContent(id),
      ]);
      const text = await fileAsText({
        id,
        name,
        content,
        path: getPath(store.getState().fs.nodes, id).join(" / "),
      });
      if (!text.trim()) throw new Error("This file is empty.");
      setAskAi({
        context:
          text.length > 200_000
            ? `${text.slice(0, 200_000)}\n…(truncated)`
            : text,
        where: "whole file",
        anchor: null,
        insert,
      });
    } catch (error) {
      setAskAiError(error instanceof Error ? error.message : String(error));
    }
  };
  const dispatch = useAppDispatch();
  const kind = kindOf(name);
  const savedMode = useAppSelector((s) => s.tabs.modes[id]);
  // Kinds without a viewer always edit, even if a mode was saved for them.
  const mode = HAS_MODES.has(kind) ? (savedMode ?? defaultMode(kind)) : "edit";
  // Binary editors save explicitly, so switching edit ⇄ view re-reads the
  // stored bytes to pick up what was just saved.
  // A file re-written from outside (a `.link` run) bumps its revision,
  // so the open editor re-reads and remounts on the new content.
  const revision = useAppSelector((s) => s.ui.contentRevision[id] ?? 0);
  const state = useFileContent(
    id,
    `${BINARY_EDITORS.has(kind) ? mode : ""}:${revision}`,
  );
  const focusRequested = useAppSelector((s) => s.ui.focusRequestId === id);
  // Latched at mount: lazy panes (Mermaid, CSV, Schema) render their first
  // frame only after their chunk loads — after the request is consumed below.
  const [focusOnMount] = React.useState(focusRequested);
  // Consume the one-shot request once the pane has mounted with it (panes
  // read it into state on their first render).
  React.useEffect(() => {
    if (focusRequested && state.status === "ready") {
      dispatch(uiActions.focusRequested(null));
    }
  }, [focusRequested, state.status, dispatch]);
  // Keeps this file's Home card picture current.
  useSnapshotCapture(id, name, bodyRef, state.status === "ready");
  const isDark = !useActiveTheme().isLight;
  const saveRef = React.useRef<(() => Promise<void> | void) | null>(null);
  // Where an editor's own top bar is merged into the file bar.
  const [barSlot, setBarSlot] = React.useState<HTMLDivElement | null>(null);
  const registerSave = React.useCallback<PaneProps["registerSave"]>((fn) => {
    saveRef.current = fn;
  }, []);

  const save = React.useCallback(async () => {
    await saveRef.current?.();
  }, []);
  useOpenEditorSave(id, save);

  // ⌘/Ctrl+S saves the active pane instead of the browser's "Save page".
  // On macOS only ⌘ saves — Control+S opens the code editor's autocomplete.
  React.useEffect(() => {
    const isMac = navigator.platform.toLowerCase().includes("mac");
    const onKey = (e: KeyboardEvent) => {
      if (
        focusedRef.current &&
        (isMac ? e.metaKey : e.ctrlKey) &&
        e.key.toLowerCase() === "s"
      ) {
        e.preventDefault();
        void save();
      }
    };
    // Capture phase: the Word/Excel editors stop keydown inside their inputs.
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [save]);

  const download = async () => {
    // Save first so the download carries the latest edits.
    await save();
    const content = await storage.getContent(id);
    // A deck is stored as the app's JSON; hand out a real PowerPoint file.
    if (kind === "pptx" && typeof content === "string") {
      const [{ parsePptx }, { buildPptx, PPTX_MIME }] = await Promise.all([
        import("@/lib/pptx-doc"),
        import("@/lib/pptx-export"),
      ]);
      const title = name.slice(0, baseNameLength(name)) || "presentation";
      downloadFile(
        `${title}.pptx`,
        await buildPptx(parsePptx(content), title),
        PPTX_MIME,
      );
      return;
    }
    const out = await downloadPayload(name, content);
    downloadFile(out.name, out.content, out.mime);
  };

  let body: React.ReactNode;
  if (state.status === "loading") {
    // Same skeleton the pane's Suspense shows while its chunk loads, so
    // reading the file and loading the editor read as one continuous state.
    body = <PaneSkeleton kind={kind} mode={mode} name={name} id={id} />;
  } else if (state.status === "error") {
    body = (
      <PaneMessage tone="error">
        Could not read this file: {state.error}
      </PaneMessage>
    );
  } else {
    const props: PaneProps = {
      id,
      name,
      content: state.content,
      isDark,
      autoFocus: focusOnMount || focusRequested,
      registerSave,
    };
    body = renderPane(kind, { ...props, mode });
  }

  return (
    // Keyed per file by EditorArea, so each tab switch eases the new file in.
    <m.section
      aria-label={name}
      data-testid="editor-pane"
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={enter}
      className="flex min-h-0 flex-1 flex-col"
    >
      <PaneToolbar
        id={id}
        name={name}
        kind={kind}
        mode={mode}
        onMode={async (next) => {
          // Store the latest edits before the other mode re-reads the bytes.
          if (BINARY_EDITORS.has(kind) && mode === "edit") {
            await Promise.resolve(save()).catch(() => undefined);
          }
          dispatch(tabsActions.modeSet({ id, mode: next }));
        }}
        onDownload={download}
        onAskAi={
          kind === "chat"
            ? undefined
            : kind === "mermaid"
              ? // Diagrams use their own AI bar under the preview.
                () => openMermaidAi({ fileId: id })
              : () => void askAboutFile()
        }
        askAiError={askAiError}
        slotRef={setBarSlot}
        onToggleOrientation={
          side
            ? () => dispatch(tabsActions.splitOrientationToggled())
            : undefined
        }
        onClosePane={
          side
            ? () =>
                dispatch(
                  tabsActions.splitClosed(side === "start" ? "end" : "start"),
                )
            : undefined
        }
      />
      {/* Clip sideways only: Monaco mounts its hovers (e.g. the find widget's
          button tooltips) inside the editor and places them above its top
          edge, which a vertical clip here would cut off. Panes size to this
          box and scroll internally, so nothing else overflows vertically. */}
      <div
        ref={bodyRef}
        className="bg-app-bg relative min-h-0 flex-1 overflow-x-clip"
      >
        {/* Binary panes remount per mode (they re-read the saved bytes);
            CSV keeps its in-memory text across Raw ⇄ Table. */}
        <ErrorBoundary
          key={`${BINARY_EDITORS.has(kind) ? `${id}:${mode}` : id}:${revision}`}
          fallback={(error, reset) => <PaneError error={error} reset={reset} />}
        >
          <FileBarSlotProvider slot={barSlot}>
            <PaneFocusProvider value={focused}>
              <SearchablePane paneKey={id} label={name} rootRef={bodyRef}>
                {/* Content that was waited for (chunk, file read) eases in
                    out of a blur once its skeleton goes. */}
                <SkeletonRevealScope target={bodyRef}>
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
                </SkeletonRevealScope>
              </SearchablePane>
            </PaneFocusProvider>
          </FileBarSlotProvider>
        </ErrorBoundary>
        {/* Floating Ask AI chrome is left out of Home snapshots. */}
        <div data-snapshot-skip data-dual-search-skip className="contents">
          {/* Chats take references themselves; every other editor can send
              selected text to one. */}
          {kind === "chat" ? null : (
            <AskAiSelection
              containerRef={bodyRef}
              onAsk={
                kind === "mermaid"
                  ? (request) =>
                      openMermaidAi({
                        fileId: id,
                        selection: {
                          text: request.context,
                          where: request.where,
                        },
                      })
                  : setAskAi
              }
            />
          )}
          {/* Kept mounted while it closes, so the card can shrink away. */}
          <AnimatePresence>
            {askAi ? (
              <React.Suspense
                key={askAi.context.length + askAi.where}
                fallback={null}
              >
                <AskAiPanel
                  fileId={id}
                  fileName={name}
                  request={askAi}
                  paneRect={bodyRef.current?.getBoundingClientRect()}
                  onClose={() => setAskAi(null)}
                />
              </React.Suspense>
            ) : null}
          </AnimatePresence>
        </div>
      </div>
    </m.section>
  );
}

function PaneToolbar({
  id,
  name,
  kind,
  mode,
  onMode,
  onDownload,
  onAskAi,
  askAiError,
  slotRef,
  onClosePane,
  onToggleOrientation,
}: {
  id: string;
  name: string;
  kind: FileKind;
  mode: TabMode;
  onMode: (mode: TabMode) => void;
  onDownload: () => void;
  /** Opens the inline Ask AI panel about the whole file. */
  onAskAi?: () => void;
  askAiError?: string | null;
  slotRef: (el: HTMLDivElement | null) => void;
  /** Set in a split: closes this pane, leaving the other one. */
  onClosePane?: () => void;
  /** Set in a split: flips it between side by side and stacked. */
  onToggleOrientation?: () => void;
}) {
  const dispatch = useAppDispatch();
  const stacked = useAppSelector((s) => s.tabs.split?.orientation === "column");
  const nodes = useAppSelector((s) => s.fs.nodes);
  const saveState = useAppSelector((s) => s.ui.saveState[id]);
  const path = getPath(nodes, id);

  return (
    // Touch: one step taller, so the finger-sized (36px) buttons get a margin.
    <div className="border-app-border bg-app-bg flex h-9 shrink-0 items-center gap-2 border-b px-3 pointer-coarse:h-11">
      <nav
        aria-label="Path"
        className="flex min-w-0 shrink items-center gap-1 text-[12px]"
      >
        {path.map((part, i) => {
          const last = i === path.length - 1;
          return (
            <React.Fragment key={i}>
              {i > 0 ? <span className="text-app-dim">/</span> : null}
              {last ? (
                <span className="text-app-bright flex min-w-0 items-center gap-1.5 truncate font-semibold">
                  <FileIcon name={name} />
                  {part}
                </span>
              ) : (
                <button
                  type="button"
                  title={`Show “${part}” in the explorer`}
                  aria-label={`Show folder ${part} in the explorer`}
                  className="text-app-dim hover:text-app-accent truncate pointer-coarse:min-h-9 pointer-coarse:px-1"
                  onClick={() => {
                    // Reveal the folder in the explorer.
                    let cur = nodes[id];
                    for (let j = path.length - 1; j > i && cur?.parentId; j--) {
                      cur = nodes[cur.parentId];
                    }
                    if (cur) {
                      dispatch(uiActions.sidebarSet(true));
                      dispatch(fsActions.selected(cur.id));
                    }
                  }}
                >
                  {part}
                </button>
              )}
            </React.Fragment>
          );
        })}
      </nav>

      {/* Editors with their own top bar render it here (see FileBarSlot).
          Too wide for the bar: it scrolls, with arrows like the tab strip. */}
      <ScrollRow
        className="min-w-0 flex-1"
        align="end"
        label="toolbar"
        contentRef={slotRef}
        testId="pane-toolbar-slot"
      />

      {/* Every editor autosaves silently; only a failed save is shown. */}
      <SaveError failed={saveState === "error"} />

      {HAS_MODES.has(kind) ? (
        <ButtonGroup role="radiogroup" aria-label="Mode">
          <ModeButton
            active={mode === "edit"}
            label={kind === "csv" || kind === "schema" ? "Raw" : "Edit"}
            hint={
              kind === "csv" || kind === "schema"
                ? "Edit the raw text source"
                : "Edit this file"
            }
            onClick={() => onMode("edit")}
          >
            {kind === "csv" || kind === "schema" ? <IconCode /> : <IconEdit />}
          </ModeButton>
          <ModeButton
            active={mode === "view"}
            label={
              kind === "csv" ? "Table" : kind === "schema" ? "Builder" : "View"
            }
            hint={
              kind === "csv"
                ? "Show as a sortable table"
                : kind === "schema"
                  ? "Edit visually with the schema builder"
                  : "Read-only preview"
            }
            onClick={() => onMode("view")}
          >
            {kind === "csv" ? (
              <IconTable />
            ) : kind === "schema" ? (
              <IconHierarchy2 />
            ) : (
              <IconEye />
            )}
          </ModeButton>
        </ButtonGroup>
      ) : null}

      {onAskAi ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              data-testid="pane-ask-ai-button"
              aria-label="Ask AI about this file"
              className={cn(
                TOOLBAR_BTN,
                "w-7 px-0",
                askAiError && "text-app-error",
              )}
              onClick={onAskAi}
            >
              <IconSparkles />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            {askAiError
              ? `Can't read this file for AI: ${askAiError}`
              : "Ask AI about this file — or select text to ask about just that"}
          </TooltipContent>
        </Tooltip>
      ) : null}

      <ButtonGroup aria-label="File">
        {isAppFileName(name) ? null : <RelatedFiles id={id} />}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              data-testid="pane-download-button"
              aria-label={`Download ${KIND_LABEL[kind]} file`}
              className={cn(TOOLBAR_BTN, "w-7 px-0")}
              onClick={onDownload}
            >
              <IconDownload />
            </Button>
          </TooltipTrigger>
          <TooltipContent side="bottom">
            Download {name} to your computer
          </TooltipContent>
        </Tooltip>
        {isVersioned(name) ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                data-testid="pane-history-button"
                aria-label="Version history"
                className={cn(TOOLBAR_BTN, "w-7 px-0")}
                onClick={() => dispatch(uiActions.historyOpened(id))}
              >
                <IconHistory />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              Version history — compare with or restore an earlier version
            </TooltipContent>
          </Tooltip>
        ) : null}
        {onToggleOrientation ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                data-testid="pane-split-orientation-button"
                aria-label={
                  stacked ? "Split left and right" : "Split top and bottom"
                }
                className={cn(TOOLBAR_BTN, "w-7 px-0")}
                onClick={onToggleOrientation}
              >
                {stacked ? <IconLayoutColumns /> : <IconLayoutRows />}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {stacked
                ? "Put the two panes side by side (left and right)"
                : "Stack the two panes (top and bottom)"}
            </TooltipContent>
          </Tooltip>
        ) : null}
        {onClosePane ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                data-testid="pane-close-split-button"
                aria-label="Close this pane"
                className={cn(TOOLBAR_BTN, "w-7 px-0")}
                onClick={onClosePane}
              >
                <IconX />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="bottom">
              Close this pane — the file stays open in its tab
            </TooltipContent>
          </Tooltip>
        ) : null}
      </ButtonGroup>
    </div>
  );
}

const TOOLBAR_BTN = ui.paneToolbarBtn;

function ModeButton({
  active,
  label,
  hint,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  /** Second line of the tooltip: what this mode shows. */
  hint: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <PaneBarButton
      label={label}
      hint={hint}
      role="radio"
      aria-checked={active}
      data-active={active || undefined}
      onClick={onClick}
    >
      {children}
    </PaneBarButton>
  );
}

/** "Not saved" warning, faded in when a save fails and out once one succeeds. */
function SaveError({ failed }: { failed: boolean }) {
  return (
    <AnimatePresence initial={false}>
      {failed ? (
        <m.span
          initial={{ opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0, transition: quick }}
          exit={{ opacity: 0, y: -3, transition: exit }}
          role="alert"
          data-testid="pane-save-error-message"
          className="text-app-error flex items-center gap-1 font-mono text-[11px]"
        >
          <IconAlertTriangle className="size-3" /> Not saved
        </m.span>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * What a pane shows when its editor throws. A bug gets "Try again", which
 * re-renders the editor. A part of the app that failed to download (network
 * drop, or the app was updated while the window stayed open, as the desktop
 * app often does) can't be retried in place, so it gets "Reload app": open
 * editors save first, then the page reloads onto the current version.
 */
function PaneError({ error, reset }: { error: Error; reset: () => void }) {
  const chunk = isChunkLoadError(error);
  const [reloading, setReloading] = React.useState(false);
  const reload = async () => {
    setReloading(true);
    await saveAllOpenEditors();
    window.location.reload();
  };
  return (
    <div role="alert" className="pane-error">
      <p
        className="pane-error__message"
        data-testid="editor-pane-error-message"
      >
        {chunk
          ? "This editor couldn’t load. The app may have been updated, or the connection dropped."
          : "Something went wrong showing this file."}
      </p>
      {chunk ? (
        <button
          type="button"
          className="pane-error__button"
          data-testid="editor-pane-reload-button"
          disabled={reloading}
          onClick={() => void reload()}
        >
          <IconRefresh size={13} aria-hidden />
          {reloading ? "Reloading…" : "Reload app"}
        </button>
      ) : (
        <button
          type="button"
          className="pane-error__button"
          data-testid="editor-pane-retry-button"
          onClick={reset}
        >
          <IconRefresh size={13} aria-hidden />
          Try again
        </button>
      )}
    </div>
  );
}

function PaneMessage({
  tone,
  children,
}: {
  tone: "error" | "info";
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "font-description flex h-full items-center justify-center p-8 text-center text-[12px]",
        tone === "error" ? "text-app-error" : "text-app-dim",
      )}
    >
      {children}
    </div>
  );
}

/** Start screen: logo, actions, search field, then shortcuts settle in one after another. */
const START_STAGGER: Variants = {
  hidden: {},
  shown: { transition: { staggerChildren: 0.06, delayChildren: 0.02 } },
};
const START_ITEM: Variants = {
  hidden: { opacity: 0, y: 8 },
  shown: { opacity: 1, y: 0, transition: enter },
};

const QUICK_OPEN = GLOBAL_SHORTCUTS.find((s) => s.id === "quick-open")!;

/**
 * Start-screen search field: quick open's normal file search. The first
 * key typed hands the text to the palette as is, which finds (or creates)
 * files by name and opens one on Enter; `:` still gives commands there.
 * Enter on an empty field opens the palette too.
 */
function StartSearch() {
  const dispatch = useAppDispatch();
  const keys = useAppSelector((s) =>
    effectiveKeys(QUICK_OPEN, s.settings.keymap),
  );
  const [value, setValue] = React.useState("");
  const handOff = (text: string) => {
    setValue("");
    dispatch(uiActions.quickOpenStarted(text));
  };

  return (
    <label className="start-screen__search" data-testid="start-screen-search">
      <IconSearch aria-hidden className="start-screen__search-icon" />
      <input
        type="text"
        className="start-screen__search-input"
        data-testid="start-screen-search-input"
        aria-label="Search files"
        placeholder="Search files…"
        autoComplete="off"
        spellCheck={false}
        value={value}
        onChange={(e) => {
          const next = e.target.value;
          // Wait out IME composition; `onCompositionEnd` hands it off.
          if ((e.nativeEvent as InputEvent).isComposing || !next) {
            setValue(next);
          } else {
            handOff(next);
          }
        }}
        onCompositionEnd={(e) => {
          if (e.currentTarget.value) handOff(e.currentTarget.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing) {
            e.preventDefault();
            handOff(value);
          } else if (e.key === "Escape") {
            e.currentTarget.blur();
          }
        }}
      />
      {keys ? (
        <span aria-hidden className="start-screen__search-keys">
          {formatChord(keys).map((key) => (
            <Kbd key={key}>{key}</Kbd>
          ))}
        </span>
      ) : null}
    </label>
  );
}

function StartScreen() {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const selectedId = useAppSelector((s) => s.fs.selectedId);
  const isMac = navigator.platform.toLowerCase().includes("mac");
  const mod = isMac ? "⌘" : "Ctrl";
  const shortcuts: Array<[string[], string, typeof IconSearch]> = [
    [[mod, "P"], "Find a file", IconSearch],
    [[mod, "S"], "Save", IconDeviceFloppy],
    [isMac ? ["⌃", "S"] : ["Ctrl", "Space"], "Autocomplete in code", IconCode],
    [["Enter"], "Rename selected (or F2)", IconPencil],
    [
      [isMac ? "⌘" : "Ctrl", "Click"],
      "Select multiple (Shift-click for a range)",
      IconSelectAll,
    ],
    [["Del"], "Delete selected", IconTrash],
    [["↑", "↓", "←", "→"], "Navigate the explorer", IconArrowsMove],
  ];
  const [showKeys, setShowKeys] = React.useState(false);
  const keysId = React.useId();
  const reduceMotion = useReducedMotion();
  const create = (nodeType: "file" | "folder") => {
    dispatch(uiActions.sidebarSet(true));
    dispatch(
      fsActions.draftStarted({
        mode: "create",
        nodeType,
        parentId: getTargetFolderId(nodes, selectedId),
      }),
    );
  };

  return (
    <div
      data-testid="start-screen"
      className="start-screen flex min-h-0 flex-1 items-center justify-center overflow-auto p-8"
    >
      <m.div
        variants={START_STAGGER}
        initial="hidden"
        animate="shown"
        className="flex w-full max-w-md flex-col items-center gap-6 text-center"
      >
        <m.div
          variants={START_ITEM}
          className="flex flex-col items-center gap-2"
        >
          <BentoLogo className="mb-1 size-12 drop-shadow-sm" />
          <h1 className="font-display text-app-bright text-[18px] font-semibold tracking-[-0.01em]">
            What&apos;s next?
          </h1>
          <p className={ui.help}>
            {Object.keys(nodes).length > 0
              ? "Choose a file from the explorer, or create a new one."
              : "Your workspace is empty. Create a file or import some to begin."}
          </p>
        </m.div>

        <m.div
          variants={START_ITEM}
          className="flex flex-wrap items-center justify-center gap-2"
        >
          <Button
            type="button"
            size="sm"
            className={ui.solidBtn}
            onClick={() => create("file")}
          >
            <IconFilePlus className="size-3.5" />
            New file
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={ui.ghostBtn}
            onClick={() => create("folder")}
          >
            <IconFolderPlus className="size-3.5" />
            New folder
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={ui.ghostBtn}
            onClick={() =>
              dispatch(
                uiActions.importOpened(getTargetFolderId(nodes, selectedId)),
              )
            }
          >
            <IconUpload className="size-3.5" />
            Import files
          </Button>
        </m.div>

        <m.div variants={START_ITEM} className="start-screen__search-row">
          <StartSearch />
        </m.div>

        <m.div variants={START_ITEM} className="start-screen__keys">
          <button
            type="button"
            className="start-screen__keys-toggle"
            aria-expanded={showKeys}
            aria-controls={keysId}
            data-testid="start-screen-shortcuts-toggle-button"
            onClick={() => setShowKeys((v) => !v)}
          >
            <IconKeyboard aria-hidden className="start-screen__keys-icon" />
            Keyboard shortcuts
            <IconChevronDown
              aria-hidden
              className={cn(
                "start-screen__keys-chevron",
                showKeys && "start-screen__keys-chevron--open",
              )}
            />
          </button>
          <AnimatePresence initial={false}>
            {showKeys ? (
              <m.div
                key="keys"
                id={keysId}
                data-testid="start-screen-shortcuts-list"
                className="start-screen__keys-panel"
                initial={
                  reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }
                }
                animate={
                  reduceMotion ? { opacity: 1 } : { height: "auto", opacity: 1 }
                }
                exit={reduceMotion ? { opacity: 0 } : { height: 0, opacity: 0 }}
                transition={enter}
              >
                <dl className="divide-app-border border-app-border bg-app-panel w-full divide-y overflow-hidden rounded-lg border text-left">
                  {shortcuts.map(([keys, label, Icon]) => (
                    <div
                      key={label}
                      className="flex items-center justify-between gap-4 px-3 py-2"
                    >
                      <dt className="font-description text-app-text flex items-center gap-2 text-[12px]">
                        <Icon
                          aria-hidden
                          className="text-app-dim size-3.5 shrink-0"
                        />
                        {label}
                      </dt>
                      <dd className="flex shrink-0 items-center gap-1">
                        {keys.map((key) => (
                          <Kbd
                            key={key}
                            className="border-app-border-mid bg-app-bg text-app-bright inline-flex h-5 min-w-5 items-center justify-center rounded-sm border px-1.5 font-mono text-[10px]"
                          >
                            {key}
                          </Kbd>
                        ))}
                      </dd>
                    </div>
                  ))}
                </dl>
              </m.div>
            ) : null}
          </AnimatePresence>
        </m.div>
      </m.div>
    </div>
  );
}
