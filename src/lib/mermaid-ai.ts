/**
 * The Mermaid pane's AI writer: create a diagram from a description, change
 * one, or fix a parse error. Every answer is checked with Mermaid's own
 * parser; one that fails goes back to the model with the error and the
 * broken line, up to {@link MAX_REPAIRS} times, so the user almost always
 * gets a draft that draws.
 *
 * Token budget per request: the writer task (~120 words), the core rules
 * (~240) and one syntax card (~300), plus the diagram itself when there is
 * one. No other file content, no chat history.
 */
import { type AiKey, runAi, type AiTurn } from "@/lib/ai-run";
import {
  describeMermaidError,
  extractMermaid,
  type MermaidType,
} from "@/lib/mermaid-types";
import { mermaidWriterPrompt } from "@/system-prompts";

export const MAX_REPAIRS = 2;

export type MermaidTask =
  /** A new diagram from a description. */
  | { mode: "create"; type: MermaidType; request: string }
  /** `source` changed as `request` says (into `type` when it differs). */
  | {
      mode: "edit";
      type: MermaidType;
      /** The type `source` is now, when known. */
      current?: MermaidType;
      request: string;
      source: string;
      /** Selected lines the change is about, when sent from a selection. */
      focus?: { text: string; where: string };
    }
  /** `source` made to parse again. */
  | { mode: "fix"; type: MermaidType; source: string; error: string };

export type MermaidPhase =
  /** The model is writing; `text` grows. */
  | { step: "writing"; attempt: number }
  /** The answer is being parsed. */
  | { step: "checking"; attempt: number }
  /** The answer did not parse; the model is fixing it. */
  | { step: "repairing"; attempt: number; error: string };

export type MermaidResult = {
  source: string;
  /** Parse error still left after every repair, else `null`. */
  error: string | null;
  /** Model calls made (1 + repairs). */
  calls: number;
};

/** Parses `source` with Mermaid; the error message when it fails. */
export async function mermaidParseError(
  source: string,
): Promise<string | null> {
  const { default: mermaid } = await import("mermaid");
  try {
    await mermaid.parse(source);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : String(error);
  }
}

/** "Error … / Line 3: `…`" — what a model needs to find a parse error. */
function errorNote(source: string, error: string) {
  const { text, line } = describeMermaidError(source, error);
  return line
    ? `Error: ${text}\nLine ${line.number}: \`${line.text.trim()}\``
    : `Error: ${text}`;
}

function firstMessage(task: MermaidTask) {
  const type = `Diagram type: ${task.type.label} (header \`${task.type.header.split(" ")[0]}\`)`;
  switch (task.mode) {
    case "create":
      return `${type}\nDraw: ${task.request.trim()}`;
    case "edit": {
      const switching =
        task.current && task.current.id !== task.type.id
          ? `${type} — convert the diagram from ${task.current.label} to this type.`
          : `${type} — keep this type.`;
      const focus = task.focus?.text.trim()
        ? `\nThe change is about these lines (${task.focus.where}); leave the rest as it is unless the change needs it:\n<part>\n${task.focus.text.trim()}\n</part>`
        : "";
      return `${switching}\nCurrent diagram:\n<diagram>\n${task.source.trim()}\n</diagram>${focus}\nChange: ${task.request.trim()}`;
    }
    case "fix":
      return `${type}\nThis diagram does not parse. Fix only what breaks parsing.\n${errorNote(task.source, task.error)}\n<diagram>\n${task.source.trim()}\n</diagram>`;
  }
}

/**
 * Runs `task` to a checked draft. `onText` streams the answer of the
 * current call (it restarts on a repair); `onPhase` tells the UI what is
 * happening. `fresh` skips cached answers (for "Try again").
 */
export async function writeMermaid(
  task: MermaidTask,
  {
    key,
    signal,
    fresh = false,
    onPhase,
    onText,
  }: {
    key: AiKey;
    signal?: AbortSignal;
    fresh?: boolean;
    onPhase?: (phase: MermaidPhase) => void;
    onText?: (text: string) => void;
  },
): Promise<MermaidResult> {
  const system = await mermaidWriterPrompt(task.type);
  const turns: AiTurn[] = [{ role: "user", content: firstMessage(task) }];
  let source = "";
  let error: string | null = null;
  for (let attempt = 1; attempt <= MAX_REPAIRS + 1; attempt++) {
    if (attempt > 1) {
      onPhase?.({ step: "repairing", attempt, error: error ?? "" });
    } else {
      onPhase?.({ step: "writing", attempt });
    }
    const reply = await runAi({
      key,
      system,
      turns,
      signal,
      // A repair is a new question each time; only the first can repeat.
      fresh: fresh || attempt > 1,
      onText: (text) => onText?.(extractMermaid(text)),
    });
    source = extractMermaid(reply);
    onPhase?.({ step: "checking", attempt });
    error = await mermaidParseError(source);
    if (!error) return { source, error: null, calls: attempt };
    turns.push(
      { role: "assistant", content: source },
      {
        role: "user",
        content: `That does not parse.\n${errorNote(source, error)}\nReturn the whole corrected diagram.`,
      },
    );
  }
  return { source, error, calls: MAX_REPAIRS + 1 };
}
