import * as React from "react";

import type { AiKey } from "@/lib/ai-run";
import {
  type MermaidPhase,
  type MermaidTask,
  writeMermaid,
} from "@/lib/mermaid-ai";

/** Where the Mermaid pane's AI is, from idle to a draft waiting to be kept. */
export type MermaidAiState =
  | { status: "idle" }
  | {
      status: "running";
      task: MermaidTask;
      phase: MermaidPhase;
      /** The answer streamed so far (of the current call). */
      text: string;
      startedAt: number;
    }
  | {
      status: "ready";
      task: MermaidTask;
      /** The draft: shown in the preview, not yet in the file. */
      source: string;
      /** Parse error left after every repair, else `null`. */
      error: string | null;
      /** The file text the draft was made from (for the +/− line count). */
      base: string;
    }
  | { status: "failed"; task: MermaidTask; message: string };

/**
 * Runs the Mermaid writer (`writeMermaid`) for a pane and keeps its draft
 * out of the file until the user keeps it. Only one request at a time: a
 * new run stops the one before. Stops on unmount.
 */
export function useMermaidAi(aiKey: AiKey | null | undefined) {
  const [state, setState] = React.useState<MermaidAiState>({
    status: "idle",
  });
  const abortRef = React.useRef<AbortController | null>(null);
  React.useEffect(() => () => abortRef.current?.abort(), []);

  const run = React.useCallback(
    async (task: MermaidTask, base: string, fresh = false) => {
      if (!aiKey) return;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const live = () => abortRef.current === controller;
      setState({
        status: "running",
        task,
        phase: { step: "writing", attempt: 1 },
        text: "",
        startedAt: Date.now(),
      });
      try {
        const result = await writeMermaid(task, {
          key: aiKey,
          signal: controller.signal,
          fresh,
          onPhase: (phase) =>
            live() &&
            setState((s) =>
              s.status === "running"
                ? {
                    ...s,
                    phase,
                    text: phase.step === "repairing" ? "" : s.text,
                  }
                : s,
            ),
          onText: (text) =>
            live() &&
            setState((s) => (s.status === "running" ? { ...s, text } : s)),
        });
        if (!live()) return;
        setState({
          status: "ready",
          task,
          source: result.source,
          error: result.error,
          base,
        });
      } catch (error) {
        if (!live()) return;
        if (controller.signal.aborted) {
          setState({ status: "idle" });
          return;
        }
        setState({
          status: "failed",
          task,
          message: error instanceof Error ? error.message : String(error),
        });
      } finally {
        if (live()) abortRef.current = null;
      }
    },
    [aiKey],
  );

  const stop = React.useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setState({ status: "idle" });
  }, []);

  /** Back to idle (after keeping or discarding a draft). */
  const reset = React.useCallback(() => setState({ status: "idle" }), []);

  return { state, run, stop, reset };
}
