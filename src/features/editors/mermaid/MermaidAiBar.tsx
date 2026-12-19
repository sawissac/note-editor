import "@/styles/mermaid-ai.css";

import {
  IconArrowUp,
  IconCheck,
  IconChevronDown,
  IconKey,
  IconPlayerStopFilled,
  IconRefresh,
  IconSelect,
  IconSparkles,
  IconWand,
  IconX,
} from "@tabler/icons-react";
import { diffLines } from "diff";
import { AnimatePresence, m, type Variants } from "motion/react";
import * as React from "react";

import { ShimmerText } from "@/components/craft/shimmer-text";
import { ScrollRow } from "@/components/scroll-row";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { AiKey } from "@/lib/ai-run";
import { cn } from "@/lib/cn";
import { EASE_ACCELERATE, pop, quick } from "@/lib/motion";
import { MAX_REPAIRS, type MermaidTask } from "@/lib/mermaid-ai";
import {
  detectMermaidType,
  guessMermaidType,
  MERMAID_TYPES,
  type MermaidType,
  mermaidTypeById,
} from "@/lib/mermaid-types";
import {
  appendSpoken,
  DictateButton,
  DictationError,
  DictationOverlay,
  useDictation,
} from "@/features/editors/Dictation";
import type { MermaidAiState } from "@/features/editors/mermaid/use-mermaid-ai";

const isMac =
  typeof navigator !== "undefined" &&
  navigator.platform.toLowerCase().includes("mac");

/** Examples for an empty file: each fills the box (and picks its type). */
const EXAMPLES = [
  "Sign-up flow with email check and retry",
  "Checkout sequence between app, API and bank",
  "Order states from cart to delivered",
  "Database for a blog: users, posts, comments",
  "Two-week launch plan with milestones",
  "Mind map of ideas for a team offsite",
] as const;

/** One-click changes for a diagram that exists: each is sent at once. */
const QUICK_CHANGES = [
  {
    label: "Tidy up",
    request:
      "Tidy it up: consistent readable ids, short labels, clean order. Keep the meaning.",
  },
  {
    label: "Group parts",
    request:
      "Group related parts with this type's grouping (subgraphs, sections, boxes…).",
  },
  {
    label: "Add colours",
    request:
      "Add a few readable colours that show the roles of the parts: light fills, dark text.",
  },
  {
    label: "More detail",
    request: "Add the obvious missing steps or details. Keep it compact.",
  },
  {
    label: "Simplify",
    request: "Make it simpler: merge or drop minor parts, keep the main path.",
  },
] as const;

/** Lines added / removed from `base` to `draft`. */
function lineChanges(base: string, draft: string) {
  let added = 0;
  let removed = 0;
  for (const part of diffLines(base, draft)) {
    if (part.added) added += part.count ?? 0;
    if (part.removed) removed += part.count ?? 0;
  }
  return { added, removed };
}

/** "Writing flowchart…" — what the AI is doing now. */
function phaseLabel(state: Extract<MermaidAiState, { status: "running" }>) {
  const label = state.task.type.label.toLowerCase();
  switch (state.phase.step) {
    case "writing":
      return state.task.mode === "fix"
        ? "Fixing the diagram"
        : state.task.mode === "edit"
          ? `Changing the ${label}`
          : `Drawing a ${label}`;
    case "checking":
      return "Checking the syntax";
    case "repairing":
      return `Repairing syntax · try ${state.phase.attempt - 1} of ${MAX_REPAIRS}`;
  }
}

/** Each state of the bar swaps in: rises out of a blur, parts in turn. */
const VIEW: Variants = {
  hidden: { opacity: 0, y: 10, scale: 0.97, filter: "blur(6px)" },
  shown: {
    opacity: 1,
    y: 0,
    scale: 1,
    filter: "blur(0px)",
    transition: {
      ...pop,
      opacity: quick,
      filter: quick,
      staggerChildren: 0.04,
      delayChildren: 0.03,
    },
  },
  gone: {
    opacity: 0,
    y: -6,
    scale: 0.98,
    filter: "blur(4px)",
    transition: { duration: 0.1, ease: EASE_ACCELERATE },
  },
};

/** A part of a view (chip, button, counter): a small springy pop. */
const PART: Variants = {
  hidden: { opacity: 0, y: 8, scale: 0.85 },
  shown: { opacity: 1, y: 0, scale: 1, transition: { ...pop, opacity: quick } },
  gone: { opacity: 0, transition: { duration: 0.08 } },
};

/** The sparkle of a finished draft: spins in and lands with a bounce. */
const BURST: Variants = {
  hidden: { opacity: 0, scale: 0, rotate: -200 },
  shown: {
    opacity: 1,
    scale: [0, 1.35, 1],
    rotate: 0,
    transition: { duration: 0.55, ease: [0.2, 0.9, 0.3, 1.2] },
  },
  gone: { opacity: 0, scale: 0.5 },
};

/**
 * The Mermaid pane's AI bar, docked under the preview (the pane shows it
 * when the file bar's AI button is pressed). One box takes a description
 * (empty file → a new diagram) or a change (a diagram exists → the whole
 * diagram rewritten); a chip picks the diagram type, "Auto" guessing it
 * from the words as they are typed (or keeping the file's own type).
 * Example chips fill the box; quick-change chips send at once. Lines
 * selected in the editor (its "Ask AI") show as a chip and aim the change.
 *
 * While the AI works the bar shows what it is doing (writing, checking,
 * repairing a parse error) over a running progress line, with Stop; a
 * finished draft is drawn in the preview, not in the file, and the bar
 * springs into review: +/− line counters, Discard (Esc), Try again and a
 * glowing Keep (⌘/Ctrl+Enter). Each state swaps in with a blur-and-pop.
 *
 * Without a key it offers to create `keys.gemini`.
 *
 * CSS: BEM block `mermaid-ai` (`src/styles/mermaid-ai.css`).
 *
 * Test ids: `mermaid-ai-bar-request-input`, `-type-trigger`,
 * `-type-<id>-item`, `-send-button`, `-close-button`, `-focus-message`,
 * `-focus-clear-button`, `-example-<n>-button`, `-change-<n>-button`,
 * `-stop-button`, `-keep-button`, `-retry-button`, `-discard-button`,
 * `-dismiss-button`, `-create-key-button`, `-status-message`,
 * `-error-message`, `-kept-message`.
 *
 * @param props.aiKey - The workspace key; `undefined` while read, `null` none.
 * @param props.source - The file's text (decides create vs change and the
 *   current type).
 * @param props.state - The writer's state (`useMermaidAi`).
 * @param props.kept - A draft was just kept: clears the box and says so.
 * @param props.canUndo - The kept text can be undone in the editor (Edit
 *   mode), so the note mentions ⌘Z.
 * @param props.focus - Selected lines the next change is about, if any.
 * @param props.focusSignal - Bumped to put the caret in the box.
 * @param props.onClearFocus - The selection chip's × was pressed.
 * @param props.onRun - Start a task.
 * @param props.onStop - Stop the running request.
 * @param props.onKeep - Put the draft into the file; `from` is the element
 *   to celebrate from.
 * @param props.onRetry - Ask again for the same task, skipping the cache.
 * @param props.onDiscard - Drop the draft (or a failure message).
 * @param props.onClose - Hide the bar.
 * @param props.onCreateKey - Make a key file to fill in.
 */
export function MermaidAiBar({
  aiKey,
  source,
  state,
  kept = false,
  canUndo = false,
  focus = null,
  focusSignal = 0,
  onClearFocus,
  onRun,
  onStop,
  onKeep,
  onRetry,
  onDiscard,
  onClose,
  onCreateKey,
}: {
  aiKey: AiKey | null | undefined;
  source: string;
  state: MermaidAiState;
  kept?: boolean;
  canUndo?: boolean;
  focus?: { text: string; where: string } | null;
  focusSignal?: number;
  onClearFocus?: () => void;
  onRun: (task: MermaidTask) => void;
  onStop: () => void;
  onKeep: (from?: Element | null) => void;
  onRetry: () => void;
  onDiscard: () => void;
  onClose: () => void;
  onCreateKey: () => void;
}) {
  const [request, setRequest] = React.useState("");
  /** "auto" or a type id. */
  const [choice, setChoice] = React.useState("auto");
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const keepRef = React.useRef<HTMLButtonElement>(null);

  const hasDiagram = Boolean(source.trim());
  const current = hasDiagram ? detectMermaidType(source) : undefined;
  const type: MermaidType =
    mermaidTypeById(choice === "auto" ? undefined : choice) ??
    current ??
    guessMermaidType(request);
  const auto = choice === "auto";

  // Grow the box with its text, up to the CSS max height.
  React.useLayoutEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight}px`;
  }, [request, state.status]);

  // The AI button (or a selection) asked for the bar: caret into the box.
  React.useEffect(() => {
    if (!focusSignal) return;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [focusSignal]);

  // Keep / discard from anywhere while a draft waits; Esc stops a run.
  React.useEffect(() => {
    if (state.status !== "ready" && state.status !== "running") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (state.status === "running") onStop();
        else onDiscard();
      } else if (
        state.status === "ready" &&
        e.key === "Enter" &&
        (e.metaKey || e.ctrlKey)
      ) {
        e.preventDefault();
        e.stopPropagation();
        onKeep(keepRef.current);
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [state.status, onStop, onDiscard, onKeep]);

  // A kept draft clears the request; a discarded one leaves it to tweak.
  React.useEffect(() => {
    if (kept) setRequest("");
  }, [kept]);

  const send = (text = request) => {
    const words = text.trim();
    if (!words || !aiKey) return;
    if (hasDiagram) {
      onRun({
        mode: "edit",
        type,
        current,
        request: words,
        source,
        ...(focus ? { focus } : {}),
      });
    } else {
      onRun({
        mode: "create",
        type: auto ? guessMermaidType(words) : type,
        request: words,
      });
    }
  };

  // Speech to text on the bar's key: the words are sent at once, or left in
  // the box to check when the OpenRouter rewrite failed.
  const voice = useDictation({
    aiKey,
    getContext: () => ({ messages: [], draft: request }),
    // Fills the box only; the request is sent by hand.
    onText: (spoken) => {
      setRequest(appendSpoken(request, spoken));
      inputRef.current?.focus();
    },
  });

  const viewKey = aiKey === null ? "no-key" : state.status;
  let view: React.ReactNode;

  if (aiKey === null) {
    view = (
      <>
        <m.span variants={PART} className="mermaid-ai__icon">
          <IconKey aria-hidden />
        </m.span>
        <m.span variants={PART} className="mermaid-ai__text">
          Add a Gemini or OpenRouter key to draw diagrams with AI.
        </m.span>
        <m.button
          variants={PART}
          type="button"
          className="mermaid-ai__action"
          data-testid="mermaid-ai-bar-create-key-button"
          onClick={onCreateKey}
        >
          Create keys.gemini
        </m.button>
        <CloseButton onClose={onClose} />
      </>
    );
  } else if (state.status === "running") {
    const lines = state.text.trim() ? state.text.trim().split("\n").length : 0;
    const phaseKey = `${state.phase.step}-${state.phase.attempt}`;
    view = (
      <>
        <span aria-hidden className="mermaid-ai__progress" />
        <m.span
          variants={PART}
          className="mermaid-ai__icon mermaid-ai__icon--spin"
        >
          <IconSparkles aria-hidden />
        </m.span>
        <span
          className="mermaid-ai__text"
          role="status"
          aria-live="polite"
          data-testid="mermaid-ai-bar-status-message"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <m.span
              key={phaseKey}
              className="mermaid-ai__phase"
              initial={{ opacity: 0, y: 10, filter: "blur(4px)" }}
              animate={{
                opacity: 1,
                y: 0,
                filter: "blur(0px)",
                transition: { ...pop, opacity: quick, filter: quick },
              }}
              exit={{ opacity: 0, y: -10, transition: { duration: 0.12 } }}
            >
              <ShimmerText>{phaseLabel(state)}</ShimmerText>
            </m.span>
          </AnimatePresence>
          {lines ? (
            <span className="mermaid-ai__meta"> · {lines} lines</span>
          ) : null}
        </span>
        <m.button
          variants={PART}
          type="button"
          className="mermaid-ai__action"
          title="Stop (Esc)"
          data-testid="mermaid-ai-bar-stop-button"
          onClick={onStop}
        >
          <IconPlayerStopFilled aria-hidden />
          Stop
        </m.button>
      </>
    );
  } else if (state.status === "ready") {
    const { added, removed } = lineChanges(state.base, state.source);
    view = (
      <>
        <m.span
          variants={BURST}
          className="mermaid-ai__icon mermaid-ai__icon--burst"
        >
          <IconSparkles aria-hidden />
        </m.span>
        <span
          className="mermaid-ai__text"
          data-testid="mermaid-ai-bar-status-message"
        >
          <m.span variants={PART} className="mermaid-ai__headline">
            {state.error ? (
              <span className="mermaid-ai__warning">
                Draft still has an error
              </span>
            ) : (
              "Draft ready"
            )}
          </m.span>
          <m.span
            variants={PART}
            className="mermaid-ai__count mermaid-ai__count--added"
          >
            +{added}
          </m.span>
          <m.span
            variants={PART}
            className="mermaid-ai__count mermaid-ai__count--removed"
          >
            −{removed}
          </m.span>
          <m.span variants={PART} className="mermaid-ai__meta">
            lines
          </m.span>
        </span>
        <m.button
          variants={PART}
          type="button"
          className="mermaid-ai__action mermaid-ai__action--quiet"
          title="Discard (Esc)"
          data-testid="mermaid-ai-bar-discard-button"
          onClick={onDiscard}
        >
          <IconX aria-hidden />
          Discard
        </m.button>
        <m.button
          variants={PART}
          type="button"
          className="mermaid-ai__action mermaid-ai__action--quiet"
          title="Ask again"
          data-testid="mermaid-ai-bar-retry-button"
          onClick={onRetry}
        >
          <IconRefresh aria-hidden />
          Try again
        </m.button>
        <m.button
          ref={keepRef}
          variants={PART}
          whileHover={{ scale: 1.04 }}
          whileTap={{ scale: 0.94 }}
          type="button"
          className={cn(
            "mermaid-ai__action",
            "mermaid-ai__action--primary",
            !state.error && "mermaid-ai__action--glow",
          )}
          title={`Keep (${isMac ? "⌘" : "Ctrl"}+Enter)`}
          data-testid="mermaid-ai-bar-keep-button"
          onClick={(e) => onKeep(e.currentTarget)}
        >
          <IconCheck aria-hidden />
          {state.error ? "Keep anyway" : "Keep"}
        </m.button>
      </>
    );
  } else if (state.status === "failed") {
    view = (
      <>
        <m.span
          variants={PART}
          className="mermaid-ai__icon mermaid-ai__icon--error"
        >
          <IconSparkles aria-hidden />
        </m.span>
        <m.span
          variants={PART}
          role="alert"
          className="mermaid-ai__text mermaid-ai__error"
          title={state.message}
          data-testid="mermaid-ai-bar-error-message"
        >
          {state.message}
        </m.span>
        <m.button
          variants={PART}
          type="button"
          className="mermaid-ai__action mermaid-ai__action--quiet"
          data-testid="mermaid-ai-bar-dismiss-button"
          onClick={onDiscard}
        >
          Dismiss
        </m.button>
        <m.button
          variants={PART}
          type="button"
          className="mermaid-ai__action"
          data-testid="mermaid-ai-bar-retry-button"
          onClick={onRetry}
        >
          <IconRefresh aria-hidden />
          Try again
        </m.button>
      </>
    );
  } else {
    view = (
      <>
        <AnimatePresence initial={false}>
          {kept ? (
            <m.p
              key="kept"
              className="mermaid-ai__notice"
              role="status"
              data-testid="mermaid-ai-bar-kept-message"
              initial={{ opacity: 0, y: 6, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: pop }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
            >
              <m.span
                className="mermaid-ai__notice-icon"
                initial={{ scale: 0, rotate: -90 }}
                animate={{ scale: [0, 1.4, 1], rotate: 0 }}
                transition={{ duration: 0.45, delay: 0.05 }}
              >
                <IconCheck aria-hidden />
              </m.span>
              {canUndo
                ? `Kept in the file · ${isMac ? "⌘" : "Ctrl+"}Z undoes it`
                : "Kept in the file"}
            </m.p>
          ) : null}
        </AnimatePresence>
        <div className="mermaid-ai__top">
          {focus && hasDiagram ? (
            <m.span
              variants={PART}
              className="mermaid-ai__focus"
              title={focus.text.slice(0, 400)}
              data-testid="mermaid-ai-bar-focus-message"
            >
              <IconSelect aria-hidden className="mermaid-ai__chip-icon" />
              Change {focus.where}
              <button
                type="button"
                className="mermaid-ai__focus-clear"
                aria-label="Change the whole diagram instead"
                data-testid="mermaid-ai-bar-focus-clear-button"
                onClick={onClearFocus}
              >
                <IconX aria-hidden />
              </button>
            </m.span>
          ) : null}
          {!request.trim() ? (
            <ScrollRow
              className="mermaid-ai__chips"
              contentClassName="mermaid-ai__chips-track"
              label={hasDiagram ? "quick changes" : "examples"}
              testId="mermaid-ai-bar-chips"
            >
              {hasDiagram
                ? QUICK_CHANGES.map((c, i) => (
                    <m.button
                      key={c.label}
                      variants={PART}
                      whileTap={{ scale: 0.92 }}
                      type="button"
                      className="mermaid-ai__chip"
                      title={c.request}
                      disabled={!aiKey}
                      data-testid={`mermaid-ai-bar-change-${i}-button`}
                      onClick={() => send(c.request)}
                    >
                      <IconWand aria-hidden className="mermaid-ai__chip-icon" />
                      {c.label}
                    </m.button>
                  ))
                : EXAMPLES.map((example, i) => (
                    <m.button
                      key={example}
                      variants={PART}
                      whileTap={{ scale: 0.92 }}
                      type="button"
                      className="mermaid-ai__chip"
                      data-testid={`mermaid-ai-bar-example-${i}-button`}
                      onClick={() => {
                        setRequest(example);
                        inputRef.current?.focus();
                      }}
                    >
                      {example}
                    </m.button>
                  ))}
            </ScrollRow>
          ) : (
            <span className="mermaid-ai__chips" />
          )}
          <CloseButton onClose={onClose} />
        </div>
        <m.form
          variants={PART}
          className="mermaid-ai__form"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <TypePicker
            type={type}
            auto={auto}
            current={current}
            hasDiagram={hasDiagram}
            choice={choice}
            onChoice={setChoice}
          />
          <textarea
            ref={inputRef}
            rows={1}
            className="mermaid-ai__input"
            aria-label={hasDiagram ? "Describe a change" : "Describe a diagram"}
            placeholder={
              aiKey === undefined
                ? "Looking for an API key…"
                : hasDiagram
                  ? current && !auto && type.id !== current.id
                    ? `Convert to ${type.label.toLowerCase()} — any changes?`
                    : focus
                      ? `What should change in ${focus.where}?`
                      : "Describe a change — e.g. add a cancel path"
                  : "Describe a diagram — e.g. password reset flow"
            }
            value={request}
            disabled={!aiKey || voice.status !== null}
            data-testid="mermaid-ai-bar-request-input"
            onChange={(e) => setRequest(e.target.value)}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                send();
              } else if (e.key === "Escape" && !request.trim()) {
                e.preventDefault();
                onClose();
              }
            }}
          />
          <DictateButton
            voice={voice}
            testId="mermaid-ai-bar-voice-button"
            label="Describe it aloud, in English"
          />
          <m.button
            whileHover={{ scale: 1.08 }}
            whileTap={{ scale: 0.88 }}
            type="submit"
            className="mermaid-ai__send"
            aria-label={hasDiagram ? "Change the diagram" : "Draw the diagram"}
            title="Send (Enter)"
            disabled={!aiKey || !request.trim()}
            data-testid="mermaid-ai-bar-send-button"
          >
            <IconArrowUp aria-hidden />
          </m.button>
          <DictationOverlay
            voice={voice}
            className="mermaid-ai__voice-input"
            onCancel={() => inputRef.current?.focus()}
          />
        </m.form>
        <DictationError
          voice={voice}
          testId="mermaid-ai-bar-voice-error-message"
        />
      </>
    );
  }

  return (
    <div className="mermaid-ai">
      <AnimatePresence mode="wait" initial={false}>
        <m.div
          key={viewKey}
          className={cn(
            "mermaid-ai__view",
            viewKey === "idle"
              ? "mermaid-ai__view--compose"
              : "mermaid-ai__view--line",
            viewKey === "ready" && "mermaid-ai__view--review",
            viewKey === "running" && "mermaid-ai__view--busy",
          )}
          role={viewKey === "ready" ? "group" : undefined}
          aria-label={viewKey === "ready" ? "AI draft" : undefined}
          variants={VIEW}
          initial="hidden"
          animate="shown"
          exit="gone"
        >
          {view}
        </m.div>
      </AnimatePresence>
    </div>
  );
}

/** × that hides the bar. */
function CloseButton({ onClose }: { onClose: () => void }) {
  return (
    <button
      type="button"
      className="mermaid-ai__close"
      aria-label="Hide the AI bar"
      title="Hide (Esc in an empty box)"
      data-testid="mermaid-ai-bar-close-button"
      onClick={onClose}
    >
      <IconX aria-hidden />
    </button>
  );
}

/**
 * The diagram-type chip and its menu: Auto, the common types, then the
 * rest. The menu scrolls within the space above the chip.
 */
function TypePicker({
  type,
  auto,
  current,
  hasDiagram,
  choice,
  onChoice,
}: {
  type: MermaidType;
  auto: boolean;
  current: MermaidType | undefined;
  hasDiagram: boolean;
  choice: string;
  onChoice: (choice: string) => void;
}) {
  const common = MERMAID_TYPES.filter((t) => t.common);
  const more = MERMAID_TYPES.filter((t) => !t.common);
  const row = (t: MermaidType) => (
    <DropdownMenuRadioItem
      key={t.id}
      value={t.id}
      className="mermaid-ai__menu-item"
      data-testid={`mermaid-ai-bar-type-${t.id}-item`}
    >
      {t.label}
      {current?.id === t.id ? (
        <span className="mermaid-ai__menu-hint">current</span>
      ) : null}
    </DropdownMenuRadioItem>
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="mermaid-ai__type"
          title={
            auto
              ? hasDiagram && current
                ? "Diagram type: keeps the file's type"
                : "Diagram type: guessed from your words"
              : "Diagram type"
          }
          data-testid="mermaid-ai-bar-type-trigger"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            <m.span
              key={type.id}
              className="mermaid-ai__type-label"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0, transition: pop }}
              exit={{ opacity: 0, y: -8, transition: { duration: 0.1 } }}
            >
              {type.label}
            </m.span>
          </AnimatePresence>
          {auto ? <span className="mermaid-ai__type-auto">auto</span> : null}
          <IconChevronDown aria-hidden className="mermaid-ai__type-icon" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        side="top"
        collisionPadding={8}
        className="mermaid-ai__menu"
      >
        <DropdownMenuRadioGroup value={choice} onValueChange={onChoice}>
          <DropdownMenuRadioItem
            value="auto"
            className="mermaid-ai__menu-item"
            data-testid="mermaid-ai-bar-type-auto-item"
          >
            Auto
            <span className="mermaid-ai__menu-hint">
              {hasDiagram && current ? "keep this type" : "guess from words"}
            </span>
          </DropdownMenuRadioItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="mermaid-ai__menu-label">
            Common
          </DropdownMenuLabel>
          {common.map(row)}
          <DropdownMenuSeparator />
          <DropdownMenuLabel className="mermaid-ai__menu-label">
            More
          </DropdownMenuLabel>
          {more.map(row)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/**
 * Over the preview while the AI writes: the newest lines of the answer
 * streaming in (top lines fade out), and the parse error it is repairing.
 *
 * CSS: BEM block `mermaid-ai-stream` (`src/styles/mermaid-ai.css`).
 * Test id: `mermaid-ai-stream-content`.
 */
export function MermaidAiStream({
  state,
}: {
  state: Extract<MermaidAiState, { status: "running" }>;
}) {
  const tail = state.text.trimEnd().split("\n").slice(-12).join("\n");
  return (
    <m.div
      className="mermaid-ai-stream"
      aria-hidden
      data-testid="mermaid-ai-stream-content"
      initial={{ opacity: 0, y: 12, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: pop }}
      exit={{
        opacity: 0,
        y: 8,
        scale: 0.96,
        transition: { duration: 0.15, ease: EASE_ACCELERATE },
      }}
    >
      <div className="mermaid-ai-stream__head">
        <IconSparkles className="mermaid-ai-stream__icon" />
        {state.task.type.label}
      </div>
      {tail ? <pre className="mermaid-ai-stream__code">{tail}</pre> : null}
      {state.phase.step === "repairing" ? (
        <p className="mermaid-ai-stream__error">
          {state.phase.error.split("\n")[0]}
        </p>
      ) : null}
    </m.div>
  );
}
