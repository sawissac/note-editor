import "@/styles/tsp-pane.css";
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconClearAll,
  IconCodeDots,
  IconInfoCircle,
  IconLoader2,
  IconPlayerPlay,
  IconPlayerStop,
  IconTerminal2,
} from "@tabler/icons-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  ResizableGroup,
  ResizableHandle,
  ResizablePanel,
} from "@/components/ui/resizable";
import { cn } from "@/lib/cn";
import type {
  TspLevel,
  TspRequest,
  TspResponse,
  TspTable,
} from "@/lib/tsp-worker";
import TspWorker from "@/lib/tsp-worker?worker";
import {
  inlineSourceMap,
  offsetAt,
  type PositionMapper,
  positionMapper,
  rewriteImports,
  type SourcePosition,
} from "@/lib/tsp-run";
import { saveContent } from "@/store/actions";
import { useAppDispatch } from "@/store";
import type {
  CodeEditorApi,
  EditorMarker,
} from "@/features/editors/CodeEditor";
import { FileBarSlot } from "@/features/editors/file-bar-slot";
import { LazyCodeEditor } from "@/features/editors/LazyCodeEditor";
import {
  type PaneProps,
  useSaveHandler,
} from "@/features/editors/pane-context";
import { useDebouncedSave } from "@/features/editors/use-file-content";

/** Console lines kept on screen; older ones scroll away for good. */
const MAX_ENTRIES = 2000;

const INLAY_KEY = "bento.tsp.inlayHints";

type EntryLevel = TspLevel | "system";

type Entry = {
  id: number;
  level: EntryLevel;
  text: string;
  depth: number;
  /** Where in the TypeScript source it came from. */
  at?: SourcePosition;
  table?: TspTable;
};

type RunStatus =
  | { state: "idle" }
  | { state: "compiling" }
  | { state: "running" }
  | { state: "done"; ms: number; failed: boolean }
  /** The top level finished but timers / promises are still printing. */
  | { state: "background"; ms: number }
  | { state: "stopped" };

type Tab = "console" | "problems" | "js";

function readInlayPref() {
  try {
    return localStorage.getItem(INLAY_KEY) === "1";
  } catch {
    return false;
  }
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function formatMs(ms: number) {
  return ms < 1
    ? "<1 ms"
    : ms < 1000
      ? `${Math.round(ms)} ms`
      : `${(ms / 1000).toFixed(2)} s`;
}

/**
 * TypeScript playground (`.tsp`): Monaco with the full TypeScript language
 * service — completions, hovers with types, signature help, go-to-definition,
 * rename, live type errors and optional inline type hints — above a console.
 *
 * Run (⌘/Ctrl+Enter) compiles with the same worker that types the editor and
 * runs the result as an ES module in a fresh Web Worker: top-level `await`,
 * bare imports from esm.sh, and Stop always works, even on an endless loop.
 * Console calls are formatted in the worker and tagged with their source
 * line, mapped back through the source map so a click jumps to it.
 */
export default function TspPane({
  id,
  name,
  content,
  autoFocus,
  registerSave,
}: PaneProps) {
  const dispatch = useAppDispatch();
  const [text, setText] = React.useState(
    typeof content === "string" ? content : "",
  );
  const textRef = React.useRef(text);
  const [focusOnMount] = React.useState(autoFocus);
  const apiRef = React.useRef<CodeEditorApi | null>(null);
  const save = useDebouncedSave(
    (value) => void dispatch(saveContent(id, value)),
  );
  useSaveHandler(registerSave, () => dispatch(saveContent(id, text)));

  const modelPath = `${id}.ts`;
  const [status, setStatus] = React.useState<RunStatus>({ state: "idle" });
  const statusRef = React.useRef(status);
  statusRef.current = status;
  const [entries, setEntries] = React.useState<Entry[]>([]);
  const [markers, setMarkers] = React.useState<EditorMarker[]>([]);
  const markersRef = React.useRef(markers);
  markersRef.current = markers;
  const [emitted, setEmitted] = React.useState("");
  const [tab, setTab] = React.useState<Tab>("console");
  const [showOutput, setShowOutput] = React.useState(false);
  const [inlayHints, setInlayHints] = React.useState(readInlayPref);

  const workerRef = React.useRef<Worker | null>(null);
  const urlRef = React.useRef<string | null>(null);
  const mapperRef = React.useRef<PositionMapper>(() => null);
  const runIdRef = React.useRef(0);
  const nextEntryId = React.useRef(0);

  // Console lines arrive in bursts; batch them into one render per frame.
  const pendingRef = React.useRef<Entry[]>([]);
  const frameRef = React.useRef(0);
  const flush = React.useCallback(() => {
    frameRef.current = 0;
    const batch = pendingRef.current;
    pendingRef.current = [];
    if (batch.length === 0) return;
    setEntries((prev) => {
      const next = prev.concat(batch);
      return next.length > MAX_ENTRIES ? next.slice(-MAX_ENTRIES) : next;
    });
  }, []);
  const push = React.useCallback(
    (entry: Omit<Entry, "id">) => {
      pendingRef.current.push({ ...entry, id: nextEntryId.current++ });
      frameRef.current ||= requestAnimationFrame(flush);
    },
    [flush],
  );
  const clearConsole = React.useCallback(() => {
    pendingRef.current = [];
    setEntries([]);
  }, []);

  /** Ends the current run's worker; `announce` when the user asked. */
  const stop = React.useCallback(
    (announce: boolean) => {
      runIdRef.current++;
      workerRef.current?.terminate();
      workerRef.current = null;
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
      if (announce) {
        push({ level: "system", text: "Stopped.", depth: 0 });
        setStatus({ state: "stopped" });
      }
    },
    [push],
  );

  React.useEffect(
    () => () => {
      stop(false);
      cancelAnimationFrame(frameRef.current);
    },
    [stop],
  );

  const mapAt = (at: SourcePosition | undefined) =>
    at ? (mapperRef.current(at) ?? undefined) : undefined;

  const onMessage = (message: TspResponse) => {
    switch (message.type) {
      case "log":
        push({
          level: message.level,
          text: message.text,
          depth: message.depth,
          at: mapAt(message.at),
          table: message.table,
        });
        if (statusRef.current.state === "done") {
          setStatus({ state: "background", ms: statusRef.current.ms });
        }
        break;
      case "error":
        push({
          level: "error",
          text: message.text,
          depth: 0,
          at: mapAt(message.at),
        });
        break;
      case "clear":
        clearConsole();
        break;
      case "truncated":
        push({
          level: "system",
          text: `Output stopped after ${message.limit.toLocaleString()} messages; the code is still running.`,
          depth: 0,
        });
        break;
      case "done":
        setStatus({ state: "done", ms: message.ms, failed: message.failed });
        break;
    }
  };
  const onMessageRef = React.useRef(onMessage);
  onMessageRef.current = onMessage;

  const execute = React.useCallback(async () => {
    stop(false);
    const runId = runIdRef.current;
    clearConsole();
    setShowOutput(true);
    setTab("console");
    setStatus({ state: "compiling" });
    try {
      const { compileTsp } = await import("@/lib/tsp-compile");
      const out = await compileTsp(modelPath);
      if (runId !== runIdRef.current) return;
      const errors = markersRef.current.filter(
        (m) => m.severity !== "warning",
      ).length;
      if (errors > 0) {
        push({
          level: "system",
          text: `${plural(errors, "type error")} — running anyway.`,
          depth: 0,
        });
      }
      const js = rewriteImports(out.js);
      setEmitted(js.replace(/\n?\/\/# sourceMappingURL=.*\s*$/, "\n"));
      mapperRef.current = positionMapper(out.map);
      const url = URL.createObjectURL(
        new Blob([inlineSourceMap(js, out.map, textRef.current, name)], {
          type: "text/javascript",
        }),
      );
      const worker = new TspWorker();
      workerRef.current = worker;
      urlRef.current = url;
      worker.onmessage = (event: MessageEvent<TspResponse>) => {
        if (runId === runIdRef.current) onMessageRef.current(event.data);
      };
      worker.onerror = (event) => {
        event.preventDefault();
        if (runId !== runIdRef.current) return;
        push({
          level: "error",
          text: event.message || "The run could not start.",
          depth: 0,
        });
        setStatus({ state: "done", ms: 0, failed: true });
      };
      worker.postMessage({ type: "run", url } satisfies TspRequest);
      setStatus({ state: "running" });
    } catch (error) {
      if (runId !== runIdRef.current) return;
      push({
        level: "error",
        text: error instanceof Error ? error.message : String(error),
        depth: 0,
      });
      setStatus({ state: "done", ms: 0, failed: true });
    }
  }, [clearConsole, modelPath, name, push, stop]);

  const reveal = React.useCallback((at: SourcePosition) => {
    const source = textRef.current;
    const start = offsetAt(source, at);
    const lineEnd = source.indexOf("\n", start);
    apiRef.current?.reveal(start, lineEnd === -1 ? source.length : lineEnd);
  }, []);

  const errorCount = markers.filter((m) => m.severity !== "warning").length;
  const busy = status.state === "compiling" || status.state === "running";
  const live = busy || status.state === "background";
  const mod = navigator.platform.toLowerCase().includes("mac") ? "⌘" : "Ctrl+";

  return (
    <>
      <FileBarSlot>
        {errorCount > 0 ? (
          <button
            type="button"
            className="tsp-pane__errors"
            title="Show type errors"
            data-testid="tsp-pane-errors-button"
            onClick={() => {
              setShowOutput(true);
              setTab("problems");
            }}
          >
            <IconAlertCircle aria-hidden className="tsp-pane__icon" />
            {plural(errorCount, "error")}
          </button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="tsp-pane__toggle"
          data-active={inlayHints || undefined}
          aria-pressed={inlayHints}
          aria-label="Inline type hints"
          title={
            inlayHints ? "Hide inline type hints" : "Show inline type hints"
          }
          data-testid="tsp-pane-inlay-toggle-button"
          onClick={() =>
            setInlayHints((on) => {
              try {
                localStorage.setItem(INLAY_KEY, on ? "0" : "1");
              } catch {
                // Private mode: the toggle still works for this session.
              }
              return !on;
            })
          }
        >
          <IconCodeDots aria-hidden className="pane-icon" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="tsp-pane__toggle"
          data-active={showOutput || undefined}
          aria-pressed={showOutput}
          aria-label={showOutput ? "Hide console" : "Show console"}
          title={showOutput ? "Hide console" : "Show console"}
          data-testid="tsp-pane-output-toggle-button"
          onClick={() => setShowOutput((v) => !v)}
        >
          <IconTerminal2 aria-hidden className="pane-icon" />
        </Button>
        {live ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="tsp-pane__action"
            title="Stop the running code"
            data-testid="tsp-pane-stop-button"
            onClick={() => stop(true)}
          >
            <IconPlayerStop className="tsp-pane__icon" />
            Stop
          </Button>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="tsp-pane__action"
          title={`Compile and run (${mod}Enter)`}
          disabled={status.state === "compiling"}
          data-testid="tsp-pane-run-button"
          onClick={() => void execute()}
        >
          {busy ? (
            <IconLoader2 className="tsp-pane__icon tsp-pane__icon--spin" />
          ) : (
            <IconPlayerPlay className="tsp-pane__icon" />
          )}
          Run
          <span className="tsp-pane__shortcut">{mod}↵</span>
        </Button>
      </FileBarSlot>
      <ResizableGroup orientation="vertical">
        <ResizablePanel id="tsp-source" defaultSize="62%" minSize="120px">
          <LazyCodeEditor
            path={modelPath}
            language="typescript"
            aria-label="TypeScript source"
            data-testid="tsp-pane-source-input"
            autoFocus={focusOnMount}
            defaultValue={text}
            apiRef={apiRef}
            inlayHints={inlayHints}
            onMarkersChange={setMarkers}
            onRun={() => void execute()}
            onChange={(value) => {
              textRef.current = value;
              setText(value);
              save(value);
            }}
          />
        </ResizablePanel>
        {showOutput ? (
          <>
            <ResizableHandle />
            <ResizablePanel id="tsp-output" defaultSize="38%" minSize="90px">
              <div className="tsp-pane__output" data-testid="tsp-pane-output">
                <div className="tsp-pane__tabs" role="tablist">
                  <TabButton tab="console" current={tab} onPick={setTab}>
                    Console
                    {entries.length > 0 ? (
                      <span className="tsp-pane__count">{entries.length}</span>
                    ) : null}
                  </TabButton>
                  <TabButton tab="problems" current={tab} onPick={setTab}>
                    Problems
                    {markers.length > 0 ? (
                      <span
                        className={cn(
                          "tsp-pane__count",
                          errorCount > 0 && "tsp-pane__count--error",
                        )}
                      >
                        {markers.length}
                      </span>
                    ) : null}
                  </TabButton>
                  <TabButton tab="js" current={tab} onPick={setTab}>
                    JavaScript
                  </TabButton>
                  <span
                    className="tsp-pane__status"
                    data-testid="tsp-pane-status-message"
                  >
                    <StatusText status={status} />
                  </span>
                  {tab === "console" ? (
                    <button
                      type="button"
                      className="tsp-pane__clear"
                      aria-label="Clear console"
                      title="Clear console"
                      data-testid="tsp-pane-clear-button"
                      onClick={clearConsole}
                    >
                      <IconClearAll aria-hidden className="tsp-pane__icon" />
                    </button>
                  ) : null}
                </div>
                {tab === "console" ? (
                  <ConsoleView
                    entries={entries}
                    status={status}
                    mod={mod}
                    onReveal={reveal}
                  />
                ) : tab === "problems" ? (
                  <ProblemsView markers={markers} onReveal={reveal} />
                ) : (
                  <pre
                    className="tsp-pane__js"
                    data-testid="tsp-pane-js-content"
                  >
                    {emitted ||
                      "Run once to see the JavaScript TypeScript compiles to."}
                  </pre>
                )}
              </div>
            </ResizablePanel>
          </>
        ) : null}
      </ResizableGroup>
    </>
  );
}

function TabButton({
  tab,
  current,
  onPick,
  children,
}: {
  tab: Tab;
  current: Tab;
  onPick: (tab: Tab) => void;
  children: React.ReactNode;
}) {
  const selected = tab === current;
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      className={cn("tsp-pane__tab", selected && "tsp-pane__tab--selected")}
      data-testid={`tsp-pane-${tab}-tab`}
      onClick={() => onPick(tab)}
    >
      {children}
    </button>
  );
}

function StatusText({ status }: { status: RunStatus }) {
  switch (status.state) {
    case "idle":
      return null;
    case "compiling":
      return <>Compiling…</>;
    case "running":
      return <>Running…</>;
    case "background":
      return <>Finished in {formatMs(status.ms)} · timers still running</>;
    case "stopped":
      return <>Stopped</>;
    case "done":
      return (
        <span className={cn(status.failed && "tsp-pane__status-failed")}>
          {status.failed ? "Failed" : "Finished"} in {formatMs(status.ms)}
        </span>
      );
  }
}

const LEVEL_ICON: Partial<Record<EntryLevel, typeof IconInfoCircle>> = {
  info: IconInfoCircle,
  warn: IconAlertTriangle,
  error: IconAlertCircle,
  system: IconInfoCircle,
};

function ConsoleView({
  entries,
  status,
  mod,
  onReveal,
}: {
  entries: Entry[];
  status: RunStatus;
  mod: string;
  onReveal: (at: SourcePosition) => void;
}) {
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const stickRef = React.useRef(true);

  React.useLayoutEffect(() => {
    const el = scrollRef.current;
    if (el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [entries]);

  if (entries.length === 0) {
    return (
      <div
        className="tsp-pane__empty"
        data-testid="tsp-pane-console-empty-message"
      >
        {status.state === "idle"
          ? `Press ${mod}Enter or Run. The code compiles and runs in a fresh worker; console output shows here.`
          : status.state === "done" && !status.failed
            ? "Ran without printing anything."
            : null}
      </div>
    );
  }
  return (
    <div
      ref={scrollRef}
      className="tsp-pane__console"
      data-testid="tsp-pane-console-content"
      role="log"
      onScroll={(e) => {
        const el = e.currentTarget;
        stickRef.current =
          el.scrollHeight - el.scrollTop - el.clientHeight < 24;
      }}
    >
      {entries.map((entry) => {
        const Icon = LEVEL_ICON[entry.level];
        return (
          <div
            key={entry.id}
            className={cn("tsp-pane__entry", `tsp-pane__entry--${entry.level}`)}
            style={{ "--tsp-depth": entry.depth } as React.CSSProperties}
          >
            {Icon ? (
              <Icon aria-hidden className="tsp-pane__entry-icon" />
            ) : (
              <span className="tsp-pane__entry-icon" />
            )}
            {entry.table ? (
              <ConsoleTable table={entry.table} />
            ) : (
              <span className="tsp-pane__entry-text">{entry.text}</span>
            )}
            {entry.at ? (
              <button
                type="button"
                className="tsp-pane__line-link"
                title="Go to source"
                onClick={() => onReveal(entry.at!)}
              >
                line {entry.at.line}
              </button>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function ConsoleTable({ table }: { table: TspTable }) {
  return (
    <div className="tsp-pane__table-wrap">
      <table className="tsp-pane__table">
        <thead>
          <tr>
            {table.head.map((cell, i) => (
              <th key={i} className="tsp-pane__table-head">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, c) => (
                <td key={c} className="tsp-pane__table-cell">
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ProblemsView({
  markers,
  onReveal,
}: {
  markers: EditorMarker[];
  onReveal: (at: SourcePosition) => void;
}) {
  if (markers.length === 0) {
    return (
      <div
        className="tsp-pane__empty"
        data-testid="tsp-pane-problems-empty-message"
      >
        No type errors.
      </div>
    );
  }
  return (
    <ul className="tsp-pane__problems" data-testid="tsp-pane-problems-list">
      {markers.map((m, i) => {
        const error = m.severity !== "warning";
        const Icon = error ? IconAlertCircle : IconAlertTriangle;
        return (
          <li key={i}>
            <button
              type="button"
              className={cn(
                "tsp-pane__problem",
                error
                  ? "tsp-pane__problem--error"
                  : "tsp-pane__problem--warning",
              )}
              data-testid={`tsp-pane-problem-${i}-button`}
              onClick={() => onReveal({ line: m.line, column: m.column ?? 1 })}
            >
              <Icon aria-hidden className="tsp-pane__entry-icon" />
              <span className="tsp-pane__entry-text">{m.message}</span>
              <span className="tsp-pane__line-link">
                {m.line}:{m.column ?? 1}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
