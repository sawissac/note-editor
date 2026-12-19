import {
  IconAlertTriangle,
  IconFileTypePng,
  IconFileTypeSvg,
  IconLoader2,
  IconSparkles,
  IconZoomIn,
} from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { DiagramArt } from "@/components/empty-art";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { ButtonGroup } from "@/components/ui/button-group";
import {
  ResizableGroup,
  ResizableHandle,
  ResizablePanel,
} from "@/components/ui/resizable";
import { MERMAID_STARTER } from "@/lib/blank-documents";
import { MERMAID_AI_EVENT, type MermaidAiOpen } from "@/lib/ask-ai";
import { cn } from "@/lib/cn";
import { burstConfetti } from "@/lib/confetti";
import { enter, pop, quick } from "@/lib/motion";
import type { MermaidTask } from "@/lib/mermaid-ai";
import { renderMermaidPng, renderMermaidSvg } from "@/lib/mermaid-render";
import { detectMermaidType, FLOWCHART } from "@/lib/mermaid-types";
import { downloadFile } from "@/lib/storage";
import * as ui from "@/lib/ui-styles";
import { BREAKPOINT, useMediaQuery } from "@/lib/use-media-query";
import { createAtPath, saveContent } from "@/store/actions";
import { useAppDispatch } from "@/store";
import type { TabMode } from "@/store/tabs-slice";
import { FileBarSlot } from "@/features/editors/file-bar-slot";
import { LazyCodeEditor } from "@/features/editors/LazyCodeEditor";
import { MermaidZoom } from "@/features/editors/MermaidZoom";
import type { CodeEditorApi } from "@/features/editors/CodeEditor";
import {
  MermaidAiBar,
  MermaidAiStream,
} from "@/features/editors/mermaid/MermaidAiBar";
import { useMermaidAi } from "@/features/editors/mermaid/use-mermaid-ai";
import { useAiKey } from "@/features/editors/use-ai-key";
import { useDebouncedSave } from "@/features/editors/use-file-content";
import {
  type PaneProps,
  useSaveHandler,
} from "@/features/editors/pane-context";
import { DiagramSkeleton } from "@/features/editors/PaneSkeleton";

type Rendered =
  | { status: "idle" }
  | { status: "ok"; svg: string }
  | { status: "error"; error: string; svg?: string };

/**
 * Renders mermaid source to SVG, debounced. Keeps the last good diagram on
 * screen while the source has a syntax error.
 */
function useMermaidSvg(source: string, isDark: boolean, delay = 250) {
  const [state, setState] = React.useState<Rendered>({ status: "idle" });
  React.useEffect(() => {
    let live = true;
    const timer = setTimeout(async () => {
      if (!source.trim()) {
        setState({ status: "idle" });
        return;
      }
      try {
        const svg = await renderMermaidSvg(source, {
          theme: isDark ? "dark" : "default",
        });
        if (live) setState({ status: "ok", svg });
      } catch (error) {
        if (!live) return;
        const message = error instanceof Error ? error.message : String(error);
        setState((prev) => ({
          status: "error",
          error: message,
          svg: prev.status === "idle" ? undefined : prev.svg,
        }));
      }
    }, delay);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [source, isDark, delay]);
  return state;
}

/**
 * The drawn diagram (zoomable), with the parse error under it. `overlay`
 * floats over the drawing (the AI's streaming lines); `draft` frames it as
 * an AI draft not yet in the file. `onFix` adds "Fix with AI" to the error.
 */
function MermaidPreview({
  source,
  isDark,
  draft = false,
  overlay,
  onFix,
}: {
  source: string;
  isDark: boolean;
  draft?: boolean;
  overlay?: React.ReactNode;
  onFix?: (error: string) => void;
}) {
  const state = useMermaidSvg(source, isDark);
  const svg = state.status === "idle" ? undefined : state.svg;
  // A draft arriving (or being kept / dropped) replays the reveal once its
  // own drawing is ready — not on every keystroke.
  const [reveal, setReveal] = React.useState(0);
  const shownDraft = React.useRef(draft);
  React.useEffect(() => {
    if (!svg || shownDraft.current === draft) return;
    shownDraft.current = draft;
    setReveal((n) => n + 1);
  }, [svg, draft]);
  return (
    <div
      data-testid="mermaid-pane-preview-content"
      className="bg-app-bg relative flex h-full flex-col"
    >
      <div className={cn("mermaid-stage", draft && "mermaid-stage--draft")}>
        {svg ? (
          <m.div
            key={reveal}
            className="mermaid-stage__view"
            initial={
              reveal ? { opacity: 0, scale: 0.94, filter: "blur(10px)" } : false
            }
            animate={{
              opacity: 1,
              scale: 1,
              filter: "blur(0px)",
              transition: { ...pop, opacity: quick, filter: enter },
            }}
          >
            <MermaidZoom svg={svg} testId="mermaid-pane-zoom" />
          </m.div>
        ) : state.status === "idle" && source.trim() ? (
          // Mermaid is still loading or drawing the first frame.
          <DiagramSkeleton />
        ) : (
          <div className="flex min-h-0 flex-1 flex-col justify-center-safe overflow-auto p-8">
            {state.status === "idle" ? (
              <EmptyState
                testId="mermaid-pane-empty-message"
                art={<DiagramArt />}
                title="Your diagram draws here"
                tips={[
                  { icon: IconSparkles, label: "Describe it to the AI below" },
                  { icon: IconZoomIn, label: "Zoom in to inspect" },
                  { icon: IconFileTypeSvg, label: "Export as SVG or PNG" },
                ]}
              >
                Write Mermaid in Edit mode — a flowchart, sequence, class or
                Gantt diagram — or describe one below and let the AI draw it.
              </EmptyState>
            ) : null}
          </div>
        )}
        <AnimatePresence>
          {draft ? (
            <m.span
              key="draft"
              className="mermaid-stage__badge"
              data-testid="mermaid-pane-draft-message"
              initial={{ opacity: 0, y: -8, scale: 0.6 }}
              animate={{
                opacity: 1,
                y: 0,
                scale: 1,
                transition: { ...pop, delay: 0.12 },
              }}
              exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.12 } }}
            >
              <IconSparkles aria-hidden />
              AI draft — not in the file yet
            </m.span>
          ) : null}
        </AnimatePresence>
        <AnimatePresence>{overlay}</AnimatePresence>
      </div>
      {state.status === "error" ? (
        <div className="mermaid-error">
          <pre
            data-testid="mermaid-pane-error-message"
            className="mermaid-error__message"
          >
            {state.error}
          </pre>
          {onFix ? (
            <button
              type="button"
              className="mermaid-error__fix"
              title="Let the AI fix this error"
              data-testid="mermaid-pane-fix-button"
              onClick={() => onFix(state.error)}
            >
              <IconSparkles aria-hidden />
              Fix with AI
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * "Download as image" in the file bar: PNG (2× resolution) or SVG, both in
 * the light theme on white so they read anywhere they are pasted.
 */
function MermaidImageActions({
  name,
  source,
}: {
  name: string;
  source: string;
}) {
  const [busy, setBusy] = React.useState<"png" | "svg" | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const base = name.replace(/\.[^.]+$/, "") || "diagram";

  const download = async (format: "png" | "svg") => {
    setBusy(format);
    setError(null);
    try {
      if (format === "png") {
        const { png } = await renderMermaidPng(source, 2);
        downloadFile(`${base}.png`, png.slice().buffer, "image/png");
      } else {
        const svg = await renderMermaidSvg(source, {
          theme: "default",
          htmlLabels: false,
        });
        downloadFile(`${base}.svg`, svg, "image/svg+xml");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
    }
  };

  const disabled = !source.trim() || busy !== null;
  return (
    <ButtonGroup aria-label="Download as image">
      {error ? (
        <span
          data-testid="mermaid-pane-image-error-message"
          title={error}
          className="text-app-error flex items-center gap-1 px-1.5 font-mono text-[11px]"
        >
          <IconAlertTriangle className="size-3.5" /> Fix diagram
        </span>
      ) : null}
      <Button
        variant="outline"
        size="sm"
        data-testid="mermaid-pane-download-png-button"
        title="Download as PNG image"
        disabled={disabled}
        className={cn(ui.paneToolbarBtn)}
        onClick={() => void download("png")}
      >
        {busy === "png" ? (
          <IconLoader2 className="animate-spin" />
        ) : (
          <IconFileTypePng />
        )}
        PNG
      </Button>
      <Button
        variant="outline"
        size="sm"
        data-testid="mermaid-pane-download-svg-button"
        title="Download as SVG image"
        disabled={disabled}
        className={cn(ui.paneToolbarBtn)}
        onClick={() => void download("svg")}
      >
        {busy === "svg" ? (
          <IconLoader2 className="animate-spin" />
        ) : (
          <IconFileTypeSvg />
        )}
        SVG
      </Button>
    </ButtonGroup>
  );
}

/**
 * Mermaid diagrams: edit mode splits raw source and a live preview; view mode
 * shows the rendered diagram alone. The text is the source of truth.
 *
 * Both modes have an AI bar under the preview (`MermaidAiBar`), hidden until
 * asked for: the file bar's AI button toggles it (`openMermaidAi`, open state
 * kept in localStorage), Ask AI on an editor selection opens it aimed at that
 * part, and "Fix with AI" on a parse error opens it and runs. Describe a
 * diagram or a change; the answer
 * is checked with Mermaid's parser (and repaired) before it shows, as a
 * draft in the preview; Keep writes it into the file — through the editor
 * in Edit mode, so ⌘Z undoes it.
 */
export default function MermaidPane({
  id,
  name,
  content,
  mode,
  isDark,
  autoFocus,
  registerSave,
}: PaneProps & { mode: TabMode }) {
  const dispatch = useAppDispatch();
  const [text, setText] = React.useState(
    typeof content === "string" ? content : "",
  );
  const [focusOnMount] = React.useState(autoFocus);
  const save = useDebouncedSave(
    (value) => void dispatch(saveContent(id, value)),
  );
  useSaveHandler(registerSave, () => dispatch(saveContent(id, text)));
  // A tablet held upright is too narrow for source | preview side by side:
  // stack them (source above). Orientation only, so both stay mounted.
  const stacked = useMediaQuery(
    `${BREAKPOINT.compact} and ${BREAKPOINT.coarse}`,
  );
  const editorApi = React.useRef<CodeEditorApi | null>(null);

  const aiKey = useAiKey();
  const ai = useMermaidAi(aiKey);
  // The AI bar shows when asked for (the file bar's AI button, an editor
  // selection's Ask AI) and stays while the AI works or a draft waits.
  const [barOpen, setBarOpen] = React.useState(readBarOpen);
  const [focusSignal, setFocusSignal] = React.useState(0);
  const [focus, setFocus] = React.useState<MermaidAiOpen["selection"] | null>(
    null,
  );
  const setOpen = React.useCallback((open: boolean) => {
    setBarOpen(open);
    writeBarOpen(open);
    if (!open) setFocus(null);
  }, []);
  React.useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<MermaidAiOpen>).detail;
      if (detail?.fileId !== id) return;
      if (detail.selection) {
        setFocus(detail.selection);
        setOpen(true);
      } else if (barOpen && ai.state.status === "idle") {
        // The button again: hide the bar.
        setOpen(false);
        return;
      } else {
        setOpen(true);
      }
      setFocusSignal((n) => n + 1);
    };
    window.addEventListener(MERMAID_AI_EVENT, onOpen);
    return () => window.removeEventListener(MERMAID_AI_EVENT, onOpen);
  }, [id, barOpen, ai.state.status, setOpen]);
  const draft = ai.state.status === "ready" ? ai.state : null;
  const [kept, setKept] = React.useState(false);
  React.useEffect(() => {
    if (!kept) return;
    const timer = setTimeout(() => setKept(false), 4000);
    return () => clearTimeout(timer);
  }, [kept]);
  const lastTask = React.useRef<{ task: MermaidTask; base: string } | null>(
    null,
  );

  const runAi = React.useCallback(
    (task: MermaidTask, fresh = false) => {
      setKept(false);
      lastTask.current = { task, base: text };
      void ai.run(task, text, fresh);
    },
    [ai, text],
  );
  const keep = React.useCallback(
    (from?: Element | null) => {
      if (ai.state.status !== "ready") return;
      const next = ai.state.source;
      if (mode === "edit" && editorApi.current) {
        // One undoable edit; the editor's onChange saves it.
        editorApi.current.replaceAll(next);
      } else {
        setText(next);
        save(next);
      }
      ai.reset();
      setKept(true);
      setFocus(null);
      void burstConfetti(from, { pieces: 36 });
    },
    [ai, mode, save],
  );
  const retry = React.useCallback(() => {
    const last = lastTask.current;
    if (!last) return ai.reset();
    void ai.run(last.task, last.base, true);
  }, [ai]);
  const fix = React.useCallback(
    (error: string) => {
      const source = draft ? draft.source : text;
      const type = detectMermaidType(source) ?? FLOWCHART;
      setKept(false);
      setOpen(true);
      lastTask.current = {
        task: { mode: "fix", type, source, error },
        base: text,
      };
      void ai.run({ mode: "fix", type, source, error }, text);
    },
    [ai, draft, text, setOpen],
  );

  const actions = (
    <FileBarSlot>
      <MermaidImageActions name={name} source={text} />
    </FileBarSlot>
  );

  const preview = (
    <div className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <MermaidPreview
          source={draft ? draft.source : text}
          isDark={isDark}
          draft={Boolean(draft)}
          overlay={
            ai.state.status === "running" ? (
              <MermaidAiStream key="stream" state={ai.state} />
            ) : null
          }
          onFix={aiKey && ai.state.status !== "running" ? fix : undefined}
        />
      </div>
      <AnimatePresence initial={false}>
        {barOpen || ai.state.status !== "idle" ? (
          <m.div
            key="ai-bar"
            className="mermaid-pane__ai"
            initial={{ height: 0, opacity: 0 }}
            animate={{
              height: "auto",
              opacity: 1,
              transition: {
                height: { type: "spring", stiffness: 420, damping: 34 },
                opacity: quick,
              },
            }}
            exit={{
              height: 0,
              opacity: 0,
              transition: { duration: 0.18, ease: [0.4, 0, 1, 1] },
            }}
          >
            <MermaidAiBar
              aiKey={aiKey}
              source={text}
              state={ai.state}
              kept={kept}
              canUndo={mode === "edit"}
              focus={focus}
              focusSignal={focusSignal}
              onClearFocus={() => setFocus(null)}
              onRun={(task) => runAi(task)}
              onStop={ai.stop}
              onKeep={keep}
              onRetry={retry}
              onDiscard={ai.reset}
              onClose={() => setOpen(false)}
              onCreateKey={() =>
                dispatch(createAtPath(null, "keys.gemini", "file"))
              }
            />
          </m.div>
        ) : null}
      </AnimatePresence>
    </div>
  );

  if (mode === "view") {
    return (
      <>
        {actions}
        {preview}
      </>
    );
  }

  return (
    <>
      {actions}
      <ResizableGroup orientation={stacked ? "vertical" : "horizontal"}>
        <ResizablePanel defaultSize="50%" minSize="240px">
          <LazyCodeEditor
            path={`${id}.mermaid`}
            language="mermaid"
            aria-label="Mermaid source"
            data-testid="mermaid-pane-raw-input"
            placeholder={MERMAID_STARTER}
            autoFocus={focusOnMount}
            defaultValue={text}
            apiRef={editorApi}
            onChange={(value) => {
              setText(value);
              save(value);
            }}
          />
        </ResizablePanel>
        <ResizableHandle />
        <ResizablePanel minSize="240px">{preview}</ResizablePanel>
      </ResizableGroup>
    </>
  );
}

/** Whether the Mermaid AI bar is open — one choice for every diagram. */
const BAR_KEY = "mermaid-ai-bar";

function readBarOpen() {
  try {
    return localStorage.getItem(BAR_KEY) === "open";
  } catch {
    return false;
  }
}

function writeBarOpen(open: boolean) {
  try {
    if (open) localStorage.setItem(BAR_KEY, "open");
    else localStorage.removeItem(BAR_KEY);
  } catch {
    // Storage blocked: the choice lasts until the pane closes.
  }
}
