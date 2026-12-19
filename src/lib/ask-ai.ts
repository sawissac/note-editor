/**
 * "Ask AI" on selected text — the contract between editors and the button
 * EditorArea shows. Kept apart from CodeEditor so importing it never pulls
 * Monaco into the boot bundle.
 */

/** DOM event a code editor fires (bubbling) when its selection changes. */
export const CODE_SELECTION_EVENT = "app:code-selection";

/** `detail` of {@link CODE_SELECTION_EVENT}; null when nothing is selected. */
export type CodeSelection = {
  text: string;
  /** "line 4" / "lines 3–8". */
  where: string;
  /** Screen box just past the last selected line's text; the button sits to its right. */
  rect: DOMRect;
  /** From the context-menu action: ask right away. */
  ask: boolean;
  /** Swaps the selected range for new text (one undo step). */
  replace?: (text: string) => void;
};

/** What an inline "Ask AI" panel is about. */
export type AskAiRequest = {
  /** Text the AI gets as context: the selection, or the whole file. */
  context: string;
  /** Label for that context, e.g. "lines 2–3", "selection", "whole file". */
  where: string;
  /** Screen box to open next to; null opens at the pane's top right. */
  anchor: DOMRect | null;
  /** Present when the context is a selection the editor can replace. */
  replace?: (text: string) => void;
  /**
   * Present when the editor can take the answer at its cursor (the whole
   * file was asked about, nothing selected): "Insert" in the panel.
   */
  insert?: (text: string) => void;
};

/**
 * Window event EditorArea fires when Ask AI opens on the whole file: an
 * editor inside `container` (a code editor, a Markdown note) answers with
 * `insert`, which puts text at its cursor — or, where it has none yet, at
 * the end. The editor focused most recently wins (a pane can hold two).
 */
export const INSERT_CAPTURE_EVENT = "app:ask-ai-insert-capture";

/** `detail` of {@link INSERT_CAPTURE_EVENT}. */
export type InsertCapture = {
  /** The pane body: only editors inside it answer. */
  container: HTMLElement;
  insert?: (text: string) => void;
  /** When the answering editor last had the focus (0: never). */
  focusedAt?: number;
};

/** Asks the editors inside `container` for an inserter at their cursor. */
export function captureInsert(container: HTMLElement) {
  const detail: InsertCapture = { container };
  window.dispatchEvent(new CustomEvent(INSERT_CAPTURE_EVENT, { detail }));
  return detail.insert;
}

/**
 * Answers an {@link INSERT_CAPTURE_EVENT} for an editor whose root is
 * `root`: sets `insert` unless an editor focused more recently already did.
 * `focusedAt` is a `performance.now()` time, 0 when never focused.
 */
export function offerInsert(
  event: Event,
  root: Element | null,
  focusedAt: number,
  insert: (text: string) => void,
) {
  const detail = (event as CustomEvent<InsertCapture>).detail;
  if (!root || !detail.container.contains(root)) return;
  if (detail.insert && (detail.focusedAt ?? 0) >= focusedAt) return;
  detail.insert = insert;
  detail.focusedAt = focusedAt;
}

/**
 * The code inside an answer that is one fenced block (what a "rewrite
 * this" usually returns); otherwise the answer as it is.
 */
export function answerBody(answer: string) {
  const m = answer.trim().match(/^```[^\n]*\n([\s\S]*?)\n?```$/);
  return m ? m[1] : answer.trim();
}

/**
 * Window event that opens a Mermaid pane's own AI bar instead of the Ask AI
 * card: the file bar's AI button and the selection's "Ask AI" send it for
 * `.mermaid` files, so a diagram has one AI, under its preview.
 */
export const MERMAID_AI_EVENT = "app:mermaid-ai";

/** `detail` of {@link MERMAID_AI_EVENT}. */
export type MermaidAiOpen = {
  /** The pane's file. */
  fileId: string;
  /** Selected lines to aim the next change at, when sent from a selection. */
  selection?: { text: string; where: string };
};

export function openMermaidAi(detail: MermaidAiOpen) {
  window.dispatchEvent(new CustomEvent(MERMAID_AI_EVENT, { detail }));
}
