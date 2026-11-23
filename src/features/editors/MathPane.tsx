import "@/styles/math-pane.css";
import "@/styles/math-preview.css";
import {
  IconAlertTriangle,
  IconCheck,
  IconChevronDown,
  IconCopy,
  IconFileExport,
  IconMarkdown,
  IconMathFunction,
  IconExternalLink,
  IconLayoutSidebarRight,
  IconSum,
} from "@tabler/icons-react";
import { AnimatePresence, LayoutGroup, m } from "motion/react";
import * as React from "react";
import type { PanelImperativeHandle } from "react-resizable-panels";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { TexView } from "@/components/tex-view";
import { Kbd } from "@/components/ui/kbd";
import {
  ResizableGroup,
  ResizableHandle,
  ResizablePanel,
} from "@/components/ui/resizable";
import { Toggle } from "@/components/ui/toggle";
import { cn } from "@/lib/cn";
import { convertedName } from "@/lib/convert-targets";
import { baseNameLength } from "@/lib/file-types";
import { fuzzyMatch } from "@/lib/fuzzy";
import {
  alignedTex,
  type LatexPart,
  latexParts,
  lineLatex,
  type LineResult,
  type MathAnswer,
  MATH_EXAMPLES,
  runMath,
  type ScopeEntry,
  type Suggestion,
  suggestionCatalog,
  type Token,
  tokenizeLine,
  toLatexEquations,
  toMarkdownMath,
  withAnswers,
} from "@/lib/math-doc";
import { exit, glide, quick } from "@/lib/motion";
import { BREAKPOINT, useMediaQuery } from "@/lib/use-media-query";
import { createSiblingFile, saveContent } from "@/store/actions";
import { useAppDispatch } from "@/store";
import type { TabMode } from "@/store/tabs-slice";
import { FileBarSlot } from "@/features/editors/file-bar-slot";
import {
  type PaneProps,
  useSaveHandler,
} from "@/features/editors/pane-context";
import { useDebouncedSave } from "@/features/editors/use-file-content";

/** Row height and top padding of the sheet — keep in step with `math-pane.css`. */
const LINE = 26;
const PAD = 16;
/** Left padding of the code column (`--math-pad-x`). */
const PAD_X = 20;
/** An error waits this long after the last keystroke before it shows. */
const SETTLE_MS = 650;
const COPIED_MS = 1200;
/** Entries the suggestion list holds at most. */
const SUGGEST_LIMIT = 40;
/** Offered first when the suggestions open on an empty word. */
const COMMON = [
  "sqrt",
  "round",
  "abs",
  "sum",
  "mean",
  "pow",
  "log",
  "pi",
  "to",
  "total",
];

const IS_MAC =
  typeof navigator !== "undefined" &&
  navigator.platform.toLowerCase().includes("mac");

/** Ctrl+Space everywhere; Ctrl+S too on a Mac, where ⌘S (not Ctrl) saves. */
function isSuggestKey(event: React.KeyboardEvent) {
  if (!event.ctrlKey || event.metaKey || event.altKey) return false;
  return event.key === " " || (IS_MAC && event.key.toLowerCase() === "s");
}

type Ranked = { suggestion: Suggestion; indices: number[] };

/**
 * The suggestions for `word`: the file's own names first, then functions
 * and constants, then units. Fuzzy (`sqr` → sqrt, `nr` → nthRoot).
 */
function rankSuggestions(word: string, scope: ScopeEntry[]): Ranked[] {
  const own: Suggestion[] = scope.map((entry) => ({
    name: entry.name,
    kind: entry.isFunction ? "function" : "value",
    detail: entry.display,
    description: entry.isFunction
      ? "A formula defined in this file."
      : `A value named in this file (line ${entry.line + 1}).`,
  }));
  const ownNames = new Set(own.map((s) => s.name));
  const pool = [
    ...own,
    ...suggestionCatalog().filter((s) => !ownNames.has(s.name)),
  ];
  if (!word) {
    const common = COMMON.flatMap((name) => {
      const hit = pool.find((s) => s.name === name && !ownNames.has(s.name));
      return hit ? [hit] : [];
    });
    return [...own, ...common].map((suggestion) => ({
      suggestion,
      indices: [],
    }));
  }
  const bonus = {
    value: 400,
    function: 150,
    keyword: 150,
    constant: 100,
    unit: 0,
  };
  const ranked: Array<Ranked & { score: number }> = [];
  for (const suggestion of pool) {
    if (suggestion.name === word) continue;
    const hit = fuzzyMatch(word, suggestion.name, { strict: true });
    if (!hit) continue;
    const ownBonus = ownNames.has(suggestion.name) ? bonus.value : 0;
    ranked.push({
      suggestion,
      indices: hit.indices,
      score:
        hit.score + ownBonus + bonus[suggestion.kind] - suggestion.name.length,
    });
  }
  ranked.sort((a, b) => b.score - a.score);
  return ranked.slice(0, SUGGEST_LIMIT);
}

/** What the comment after a line shows right now. */
type AnswerView =
  | { kind: "value"; answer: MathAnswer; stale: boolean }
  | { kind: "error"; message: string }
  | null;

/**
 * Stable ids for the lines of a changing text, so an edit only re-animates
 * the lines it touched: the unchanged head and tail keep their ids, edited
 * lines in between keep theirs by position, and inserted lines get new ones.
 */
function useLineIds(lines: string[]) {
  const prev = React.useRef<{ lines: string[]; ids: number[] }>({
    lines: [],
    ids: [],
  });
  const counter = React.useRef(0);
  return React.useMemo(() => {
    const { lines: old, ids: oldIds } = prev.current;
    let head = 0;
    while (
      head < old.length &&
      head < lines.length &&
      old[head] === lines[head]
    ) {
      head++;
    }
    let tail = 0;
    while (
      tail < old.length - head &&
      tail < lines.length - head &&
      old[old.length - 1 - tail] === lines[lines.length - 1 - tail]
    ) {
      tail++;
    }
    const ids: number[] = new Array(lines.length);
    for (let i = 0; i < head; i++) ids[i] = oldIds[i];
    for (let j = 0; j < tail; j++) {
      ids[lines.length - 1 - j] = oldIds[old.length - 1 - j];
    }
    const oldMiddle = old.length - head - tail;
    for (let k = 0; k < lines.length - head - tail; k++) {
      ids[head + k] = k < oldMiddle ? oldIds[head + k] : ++counter.current;
    }
    prev.current = { lines, ids };
    return ids;
  }, [lines]);
}

/** `value`, but only after it has stopped changing for `delay` ms. */
function useSettled<T>(value: T, delay: number) {
  const [settled, setSettled] = React.useState(value);
  React.useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}

/** Copies `text`; `copied` names the last thing copied for a moment. */
function useCopy() {
  const [copied, setCopied] = React.useState<string | null>(null);
  const timer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(timer.current), []);
  const copy = React.useCallback((key: string, text: string) => {
    void navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(key);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(null), COPIED_MS);
  }, []);
  return { copied, copy };
}

/** Inserts `text` at the caret as one undoable edit. */
function insertText(input: HTMLTextAreaElement, text: string) {
  input.focus();
  if (!document.execCommand("insertText", false, text)) {
    input.setRangeText(text, input.selectionStart, input.selectionEnd, "end");
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

/** Offset where 0-based `line` starts. */
function lineStart(lines: string[], line: number) {
  let offset = 0;
  for (let i = 0; i < line; i++) offset += lines[i].length + 1;
  return offset;
}

/**
 * `.math` files: a calculator notebook. Write one expression per line and
 * its answer appears after it as a `// answer: …` comment, evaluated by
 * math.js as you type — numbers, units (`5 km to mile`), percentages,
 * variables and functions that carry down the page, matrices and complex
 * numbers. The answers are painted over the text, never saved into it.
 *
 * - An answer eases in when a line first evaluates and rolls to its new value
 *   when the line changes; click it to copy the value.
 * - While a line is mid-edit and does not parse, its last answer stays,
 *   faded, instead of flickering to an error; the error shows once typing
 *   pauses.
 * - The gutter marks the block around the caret (lines between blank lines
 *   or headings); the file bar shows that block's Σ total, the error count
 *   and a Copy menu: the text with answers, the LaTeX equations
 *   (`toLatexEquations`) or Markdown with ```math blocks (`toMarkdownMath`),
 *   which can also be saved as a `.md` file next to this one.
 * - View mode typesets the whole file with KaTeX; in Edit mode the Guide
 *   shows the caret line typeset ("This line").
 * - Ctrl+Space (Ctrl+S on a Mac) suggests names, functions, constants and
 *   units for the word at the caret, with each function's docs.
 * - The Guide side panel (resizable, collapsible) lists the file's named
 *   values (click one to insert it), examples in plain words, and tips.
 *
 * Test ids: `math-pane`, `math-pane-source-input`, `math-pane-answer-<line>-button`,
 * `math-pane-total-button`, `math-pane-errors-button`, `math-pane-copy-button`,
 * `math-pane-copy-answers-item`, `math-pane-copy-latex-item`, `math-pane-copy-markdown-item`,
 * `math-pane-save-markdown-item`, `math-pane-line-formula`, `math-pane-preview`,
 * `math-pane-suggest-list`, `math-pane-suggest-<name>-option`,
 * `math-pane-guide-toggle`, `math-pane-guide-panel`, `math-pane-value-<name>-button`,
 * `math-pane-example-<index>-button`.
 *
 * CSS block: `math-pane` (`src/styles/math-pane.css`).
 */
export default function MathPane({
  id,
  name,
  content,
  autoFocus,
  registerSave,
  mode,
}: PaneProps & { mode: TabMode }) {
  const dispatch = useAppDispatch();
  const [text, setText] = React.useState(
    typeof content === "string" ? content : "",
  );
  const [focusOnMount] = React.useState(autoFocus);
  const [caretLine, setCaretLine] = React.useState(0);
  const [caret, setCaret] = React.useState(0);
  const [focused, setFocused] = React.useState(false);
  const wide = useMediaQuery(BREAKPOINT.lg);
  // Seeded once: the side panel starts open on wide screens only.
  const [startOpen] = React.useState(wide);
  const [guideOpen, setGuideOpen] = React.useState(startOpen);
  const guideRef = React.useRef<PanelImperativeHandle | null>(null);
  // True for a moment after the toggle, so the panel glides open / shut
  // (dragging the handle stays 1:1).
  const [gliding, setGliding] = React.useState(false);
  const glideTimer = React.useRef<ReturnType<typeof setTimeout>>(undefined);
  React.useEffect(() => () => clearTimeout(glideTimer.current), []);
  const toggleGuide = (open: boolean) => {
    setGliding(true);
    clearTimeout(glideTimer.current);
    glideTimer.current = setTimeout(() => setGliding(false), 360);
    // Let the transition class land before the sizes change.
    requestAnimationFrame(() => {
      if (open) guideRef.current?.expand();
      else guideRef.current?.collapse();
    });
  };
  /** Open suggestion list and its highlighted row. */
  const [suggest, setSuggest] = React.useState<{ index: number } | null>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);
  const scrollerRef = React.useRef<HTMLDivElement>(null);
  const charRef = React.useRef<HTMLSpanElement>(null);
  const [charWidth, setCharWidth] = React.useState(8);
  React.useLayoutEffect(() => {
    const span = charRef.current;
    if (span) setCharWidth(span.getBoundingClientRect().width / 10);
  }, []);
  const { copied, copy } = useCopy();

  const save = useDebouncedSave(
    (value) => void dispatch(saveContent(id, value)),
  );
  useSaveHandler(registerSave, () => dispatch(saveContent(id, text)));

  const lines = React.useMemo(() => text.split("\n"), [text]);
  const ids = useLineIds(lines);
  const run = React.useMemo(() => runMath(text), [text]);
  const settled = useSettled(text, SETTLE_MS);
  const settledLines = React.useMemo(
    () => new Set(settled.split("\n")),
    [settled],
  );
  const variables = React.useMemo(
    () => new Set(run.scope.map((entry) => entry.name)),
    [run.scope],
  );

  // The last good answer of each line, shown faded while the line is mid-edit.
  const lastGood = React.useRef(new Map<number, MathAnswer>());
  const views: AnswerView[] = lines.map((line, i) => {
    const result: LineResult = run.lines[i] ?? { type: "none" };
    const lineId = ids[i];
    if (result.type === "value") {
      lastGood.current.set(lineId, result.answer);
      return { kind: "value", answer: result.answer, stale: false };
    }
    if (result.type === "error") {
      if (settledLines.has(line)) {
        return { kind: "error", message: result.message };
      }
      const last = lastGood.current.get(lineId);
      return last ? { kind: "value", answer: last, stale: true } : null;
    }
    lastGood.current.delete(lineId);
    return null;
  });

  const errorLines = views.flatMap((view, i) =>
    view?.kind === "error" ? [i] : [],
  );
  const activeBlock =
    run.blocks.find((b) => caretLine >= b.start && caretLine <= b.end) ?? null;
  const shownTotal =
    activeBlock?.answer ??
    [...run.blocks].reverse().find((b) => b.answer)?.answer ??
    null;
  const caretView = views[caretLine];

  // The caret line typeset for the Guide; while the line is mid-edit and
  // does not parse, its last good form stays (faded).
  const lastTex = React.useRef<{ line: number; tex: string } | null>(null);
  const freshTex = lineLatex(
    lines[caretLine] ?? "",
    run.lines[caretLine] ?? { type: "none" },
  );
  if (freshTex) lastTex.current = { line: caretLine, tex: freshTex };
  const caretTex =
    freshTex ??
    (lastTex.current?.line === caretLine && lines[caretLine]?.trim()
      ? lastTex.current.tex
      : null);

  /** Title of exported copies: the file name without its extension. */
  const title = name.slice(0, baseNameLength(name));
  /** Saves `output` as `<name>.<ext>` next to this file and opens it. */
  const saveCopy = (ext: "md", output: string) =>
    void dispatch(createSiblingFile(id, convertedName(name, ext), output));

  const update = (value: string) => {
    setText(value);
    save(value);
  };

  const syncCaret = () => {
    const input = inputRef.current;
    if (!input) return;
    const before = input.value.slice(0, input.selectionStart);
    setCaretLine(before.split("\n").length - 1);
    setCaret(input.selectionStart);
  };

  // The name being typed at the caret — what the suggestions complete.
  const caretLineStart = lineStart(
    lines,
    Math.min(caretLine, lines.length - 1),
  );
  const word =
    /[A-Za-z_$][\w$]*$/.exec(text.slice(caretLineStart, caret))?.[0] ?? "";
  const wordStart = caret - word.length;
  const suggestions = React.useMemo(
    () => (suggest ? rankSuggestions(word, run.scope) : []),
    // `suggest` only matters as open / closed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [suggest !== null, word, run.scope],
  );
  const suggestIndex = suggest
    ? Math.min(suggest.index, Math.max(0, suggestions.length - 1))
    : 0;

  // A new word starts at the top of the list; a new line closes it.
  React.useEffect(() => {
    setSuggest((open) => (open ? { index: 0 } : open));
  }, [word]);
  React.useEffect(() => setSuggest(null), [caretLine]);

  const accept = (suggestion: Suggestion) => {
    const input = inputRef.current;
    if (!input) return;
    const call = suggestion.kind === "function" && text[caret] !== "(";
    input.setSelectionRange(wordStart, caret);
    insertText(input, call ? `${suggestion.name}()` : suggestion.name);
    if (call) {
      const inside = input.selectionStart - 1;
      input.setSelectionRange(inside, inside);
    }
    setSuggest(null);
    syncCaret();
  };

  const selectLine = (line: number) => {
    const input = inputRef.current;
    if (!input) return;
    const start = lineStart(lines, line);
    input.focus();
    input.setSelectionRange(start, start + lines[line].length);
    setCaretLine(line);
  };

  /** Puts `snippet` on a fresh line below the caret's line. */
  const insertLine = (snippet: string) => {
    const input = inputRef.current;
    if (!input) return;
    const end = lineStart(lines, caretLine) + lines[caretLine].length;
    input.focus();
    input.setSelectionRange(end, end);
    insertText(input, lines[caretLine].trim() ? `\n${snippet}` : snippet);
    syncCaret();
  };

  const insertWord = (word: string) => {
    const input = inputRef.current;
    if (!input) return;
    insertText(input, word);
    syncCaret();
  };

  // Keep the caret on screen: the textarea is as big as its text, so the
  // scroller around it — not the textarea — has to follow the caret.
  React.useLayoutEffect(() => {
    const input = inputRef.current;
    const scroller = scrollerRef.current;
    if (!input || !scroller || document.activeElement !== input) return;
    const top = PAD + caretLine * LINE;
    if (top < scroller.scrollTop + PAD) {
      scroller.scrollTop = Math.max(0, top - PAD);
    } else if (top + LINE > scroller.scrollTop + scroller.clientHeight - PAD) {
      scroller.scrollTop = top + LINE - scroller.clientHeight + PAD;
    }
    const row = Math.min(caretLine, lines.length - 1);
    const column = input.selectionStart - lineStart(lines, row);
    // The code column starts after the sticky gutter.
    const gutter = (input.parentElement as HTMLElement).offsetLeft;
    const left = PAD_X + column * charWidth;
    if (left < scroller.scrollLeft + PAD_X) {
      scroller.scrollLeft = Math.max(0, left - PAD_X - 40);
    } else if (
      left + gutter >
      scroller.scrollLeft + scroller.clientWidth - 48
    ) {
      scroller.scrollLeft = left + gutter - scroller.clientWidth + 96;
    }
  }, [caretLine, text, lines, charWidth]);

  const tokens = React.useMemo(
    () => lines.map((line) => tokenizeLine(line, variables)),
    [lines, variables],
  );

  const copyMenu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          disabled={!run.lines.some((r) => r.type === "value")}
          title="Copy or save the sums with their answers"
          data-testid="math-pane-copy-button"
        >
          {copied === "file" || copied === "latex" || copied === "markdown" ? (
            <IconCheck className="size-3.5" />
          ) : (
            <IconCopy className="size-3.5" />
          )}
          {copied === "file"
            ? "Copied"
            : copied === "latex"
              ? "Copied LaTeX"
              : copied === "markdown"
                ? "Copied Markdown"
                : "Copy"}
          <IconChevronDown className="size-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuItem
          data-testid="math-pane-copy-answers-item"
          onSelect={() => copy("file", withAnswers(text, run))}
        >
          <IconCopy />
          Copy with answers
        </DropdownMenuItem>
        <DropdownMenuItem
          data-testid="math-pane-copy-latex-item"
          onSelect={() => copy("latex", toLatexEquations(text, run))}
        >
          <IconMathFunction />
          Copy as LaTeX
        </DropdownMenuItem>
        <DropdownMenuItem
          data-testid="math-pane-copy-markdown-item"
          onSelect={() => copy("markdown", toMarkdownMath(text, { run }))}
        >
          <IconMarkdown />
          Copy as Markdown
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          data-testid="math-pane-save-markdown-item"
          onSelect={() => saveCopy("md", toMarkdownMath(text, { title, run }))}
        >
          <IconFileExport />
          Save as Markdown file (.md)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (mode === "view") {
    return (
      <>
        <FileBarSlot>{copyMenu}</FileBarSlot>
        <MathPreview title={title} parts={latexParts(text, run)} />
      </>
    );
  }

  return (
    <>
      <FileBarSlot>
        <AnimatePresence initial={false}>
          {errorLines.length > 0 && (
            <m.button
              key="errors"
              type="button"
              className="math-pane__errors"
              title="Go to the first error"
              data-testid="math-pane-errors-button"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, transition: exit }}
              transition={glide}
              onClick={() => selectLine(errorLines[0])}
            >
              <IconAlertTriangle className="math-pane__icon" />
              {errorLines.length} {errorLines.length === 1 ? "error" : "errors"}
            </m.button>
          )}
          {shownTotal && (
            <m.button
              key="total"
              type="button"
              className={cn(
                "math-pane__total",
                copied === "total" && "math-pane__total--copied",
              )}
              title={
                activeBlock?.answer
                  ? `Sum of lines ${activeBlock.start + 1}–${activeBlock.end + 1} — click to copy`
                  : "Sum of the last block — click to copy"
              }
              data-testid="math-pane-total-button"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9, transition: exit }}
              transition={glide}
              onClick={() => copy("total", shownTotal.copy)}
            >
              {copied === "total" ? (
                <IconCheck className="math-pane__icon" />
              ) : (
                <IconSum className="math-pane__icon" />
              )}
              <RollingValue value={shownTotal.display} />
            </m.button>
          )}
        </AnimatePresence>
        {copyMenu}
        <Toggle
          size="sm"
          pressed={guideOpen}
          onPressedChange={toggleGuide}
          title="Show or hide your values, examples and tips"
          data-testid="math-pane-guide-toggle"
        >
          <IconLayoutSidebarRight />
          Guide
        </Toggle>
      </FileBarSlot>

      <div className="math-pane" data-testid="math-pane">
        <ResizableGroup
          orientation="horizontal"
          className={cn(
            "math-pane__panels",
            gliding && "math-pane__panels--gliding",
          )}
        >
          <ResizablePanel id="math-sheet" minSize="240px">
            <div ref={scrollerRef} className="math-pane__scroller">
              <div className="math-pane__sheet">
                <div className="math-pane__gutter" aria-hidden>
                  <m.div
                    className="math-pane__block-bar"
                    initial={false}
                    animate={
                      activeBlock && focused
                        ? {
                            opacity: 1,
                            y: PAD + activeBlock.start * LINE + 3,
                            height:
                              (activeBlock.end - activeBlock.start + 1) * LINE -
                              6,
                          }
                        : { opacity: 0 }
                    }
                    transition={glide}
                  />
                  {lines.map((_, i) => (
                    <GutterLine
                      key={ids[i]}
                      number={i + 1}
                      view={views[i]}
                      active={focused && i === caretLine}
                      onPick={() => selectLine(i)}
                    />
                  ))}
                </div>

                <div className="math-pane__code">
                  <div className="math-pane__highlight" aria-hidden>
                    <span ref={charRef} className="math-pane__measure">
                      0000000000
                    </span>
                    {text === "" && (
                      <div className="math-pane__placeholder">
                        Type a sum — 12 * 4, 5 km to mile, 20% of 80
                      </div>
                    )}
                    {lines.map((line, i) => (
                      <HighlightLine
                        key={ids[i]}
                        tokens={tokens[i]}
                        active={focused && i === caretLine}
                      />
                    ))}
                  </div>

                  <textarea
                    ref={inputRef}
                    className="math-pane__input"
                    value={text}
                    wrap="off"
                    spellCheck={false}
                    autoCapitalize="off"
                    autoComplete="off"
                    autoCorrect="off"
                    autoFocus={focusOnMount}
                    aria-label="Math expressions, one per line"
                    data-testid="math-pane-source-input"
                    onChange={(event) => {
                      update(event.target.value);
                      syncCaret();
                    }}
                    onSelect={syncCaret}
                    onFocus={() => {
                      setFocused(true);
                      syncCaret();
                    }}
                    // The sheet scrolls, never the textarea — a stray scroll
                    // would slide the text off its colouring.
                    onScroll={(event) => {
                      event.currentTarget.scrollTop = 0;
                      event.currentTarget.scrollLeft = 0;
                    }}
                    onBlur={() => {
                      setFocused(false);
                      setSuggest(null);
                    }}
                    onKeyDown={(event) => {
                      if (isSuggestKey(event)) {
                        event.preventDefault();
                        setSuggest({ index: 0 });
                        return;
                      }
                      if (suggest) {
                        const count = suggestions.length;
                        if (
                          event.key === "ArrowDown" ||
                          event.key === "ArrowUp"
                        ) {
                          event.preventDefault();
                          if (!count) return;
                          const step = event.key === "ArrowDown" ? 1 : -1;
                          setSuggest({
                            index: (suggestIndex + step + count) % count,
                          });
                          return;
                        }
                        if (
                          (event.key === "Enter" || event.key === "Tab") &&
                          count
                        ) {
                          event.preventDefault();
                          accept(suggestions[suggestIndex].suggestion);
                          return;
                        }
                        if (event.key === "Escape") {
                          event.preventDefault();
                          event.stopPropagation();
                          setSuggest(null);
                          return;
                        }
                        // Typing past the name (a space, an operator) closes it.
                        if (
                          event.key.length === 1 &&
                          !/[\w$]/.test(event.key)
                        ) {
                          setSuggest(null);
                        }
                      }
                      if (
                        event.key === "Tab" &&
                        !event.shiftKey &&
                        !event.metaKey &&
                        !event.ctrlKey
                      ) {
                        event.preventDefault();
                        insertText(event.currentTarget, "  ");
                      }
                    }}
                  />

                  <div className="math-pane__answers" aria-hidden>
                    {lines.map((line, i) => (
                      <AnswerLine
                        key={ids[i]}
                        line={line}
                        index={i}
                        view={views[i]}
                        copied={copied === `line:${ids[i]}`}
                        onCopy={(value) => copy(`line:${ids[i]}`, value)}
                      />
                    ))}
                  </div>

                  <AnimatePresence>
                    {suggest && (
                      <SuggestList
                        key="suggest"
                        paneId={id}
                        items={suggestions}
                        index={suggestIndex}
                        word={word}
                        left={PAD_X + (wordStart - caretLineStart) * charWidth}
                        line={caretLine}
                        lineCount={lines.length}
                        onHover={(index) => setSuggest({ index })}
                        onPick={accept}
                      />
                    )}
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </ResizablePanel>
          <ResizableHandle />
          <ResizablePanel
            id="math-guide"
            panelRef={guideRef}
            collapsible
            collapsedSize={0}
            defaultSize={startOpen ? 280 : 0}
            minSize={220}
            maxSize="60%"
            onResize={(size) => setGuideOpen(size.inPixels > 0)}
          >
            <AnimatePresence initial={false}>
              {guideOpen && (
                <GuidePanel
                  key="guide"
                  lineTex={caretTex}
                  lineStale={!freshTex}
                  scope={run.scope}
                  onInsertName={insertWord}
                  onInsertLine={insertLine}
                />
              )}
            </AnimatePresence>
          </ResizablePanel>
        </ResizableGroup>

        {/* Screen readers hear the caret line's answer as it changes. */}
        <div className="math-pane__live" aria-live="polite">
          {focused && caretView?.kind === "value" && !caretView.stale
            ? `Line ${caretLine + 1}: ${caretView.answer.copy}`
            : ""}
        </div>
      </div>
    </>
  );
}

/** A value that rolls up to its next text when it changes. */
function RollingValue({ value }: { value: string }) {
  return (
    <span className="math-pane__roll">
      <AnimatePresence mode="popLayout" initial={false}>
        <m.span
          key={value}
          className="math-pane__roll-item"
          initial={{ y: "70%", opacity: 0, filter: "blur(3px)" }}
          animate={{ y: "0%", opacity: 1, filter: "blur(0px)" }}
          exit={{
            y: "-70%",
            opacity: 0,
            filter: "blur(3px)",
            transition: exit,
          }}
          transition={glide}
        >
          {value}
        </m.span>
      </AnimatePresence>
    </span>
  );
}

const HighlightLine = React.memo(function HighlightLine({
  tokens,
  active,
}: {
  tokens: Token[];
  active: boolean;
}) {
  return (
    <div className={cn("math-pane__line", active && "math-pane__line--active")}>
      {tokens.map((token, i) => (
        <span
          key={i}
          className={cn("math-pane__token", `math-pane__token--${token.type}`)}
        >
          {token.text}
        </span>
      ))}
    </div>
  );
});

function GutterLine({
  number,
  view,
  active,
  onPick,
}: {
  number: number;
  view: AnswerView;
  active: boolean;
  onPick: () => void;
}) {
  const tone =
    view?.kind === "error"
      ? "error"
      : view?.kind === "value"
        ? view.stale
          ? "stale"
          : "value"
        : null;
  return (
    <div
      className={cn(
        "math-pane__gutter-line",
        active && "math-pane__gutter-line--active",
      )}
      onMouseDown={(event) => {
        event.preventDefault();
        onPick();
      }}
    >
      <AnimatePresence initial={false}>
        {tone && (
          <m.span
            // Remounts when the answer changes, so the dot pulses.
            key={view?.kind === "value" ? `v:${view.answer.display}` : tone}
            className={cn("math-pane__dot", `math-pane__dot--${tone}`)}
            initial={{ scale: 2.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0, opacity: 0, transition: exit }}
            transition={glide}
          />
        )}
      </AnimatePresence>
      {number}
    </div>
  );
}

function AnswerLine({
  line,
  index,
  view,
  copied,
  onCopy,
}: {
  line: string;
  index: number;
  view: AnswerView;
  copied: boolean;
  onCopy: (value: string) => void;
}) {
  return (
    <div className="math-pane__line math-pane__line--answers">
      <span className="math-pane__spacer">{line}</span>
      <AnimatePresence initial={false} mode="popLayout">
        {view?.kind === "value" && (
          <m.span
            key="value"
            className={cn(
              "math-pane__answer",
              view.stale && "math-pane__answer--stale",
              view.answer.echo && "math-pane__answer--echo",
            )}
            initial={{ opacity: 0, x: -10, filter: "blur(4px)" }}
            animate={{
              opacity: view.stale ? 0.35 : view.answer.echo ? 0.6 : 1,
              x: 0,
              filter: "blur(0px)",
            }}
            exit={{ opacity: 0, x: -6, filter: "blur(3px)", transition: exit }}
            transition={glide}
          >
            <span className="math-pane__slashes">//</span>
            <span className="math-pane__label">{view.answer.label}:</span>
            <button
              type="button"
              tabIndex={-1}
              className={cn(
                "math-pane__value",
                copied && "math-pane__value--copied",
              )}
              title="Copy this answer"
              data-testid={`math-pane-answer-${index}-button`}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => onCopy(view.answer.copy)}
            >
              <RollingValue value={view.answer.display} />
              <AnimatePresence>
                {copied && (
                  <m.span
                    key="copied"
                    className="math-pane__copied"
                    initial={{ opacity: 0, y: 4, scale: 0.9 }}
                    animate={{ opacity: 1, y: -2, scale: 1 }}
                    exit={{ opacity: 0, y: -10, transition: exit }}
                    transition={glide}
                  >
                    <IconCheck className="math-pane__copied-icon" />
                    Copied
                  </m.span>
                )}
              </AnimatePresence>
            </button>
          </m.span>
        )}
        {view?.kind === "error" && (
          <m.span
            key="error"
            className="math-pane__answer math-pane__answer--error"
            title={view.message}
            initial={{ opacity: 0, x: -4 }}
            animate={{ opacity: 1, x: [-4, 3, -2, 1, 0] }}
            exit={{ opacity: 0, transition: exit }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          >
            <span className="math-pane__slashes">//</span>
            <IconAlertTriangle className="math-pane__error-icon" />
            <span className="math-pane__error-text">{view.message}</span>
          </m.span>
        )}
      </AnimatePresence>
    </div>
  );
}

/** The suggestion list under the word being typed, with the highlighted entry's docs. */
function SuggestList({
  paneId,
  items,
  index,
  word,
  left,
  line,
  lineCount,
  onHover,
  onPick,
}: {
  paneId: string;
  items: Ranked[];
  index: number;
  word: string;
  left: number;
  line: number;
  lineCount: number;
  onHover: (index: number) => void;
  onPick: (suggestion: Suggestion) => void;
}) {
  const listRef = React.useRef<HTMLUListElement>(null);
  React.useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${index}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [index]);
  // Below the line, or above it when the line is near the end of the file.
  const below = line < 8 || line < lineCount - 8;
  const position = below
    ? { top: PAD + (line + 1) * LINE + 2 }
    : { bottom: PAD + (lineCount - line) * LINE + 2 };
  const selected = items[index]?.suggestion;
  return (
    <m.div
      className="math-pane__suggest"
      style={{ left, ...position }}
      initial={{ opacity: 0, y: below ? -6 : 6, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97, transition: exit }}
      transition={glide}
      onMouseDown={(event) => event.preventDefault()}
      data-testid="math-pane-suggest-list"
    >
      {items.length === 0 ? (
        <p className="math-pane__suggest-empty">Nothing matches “{word}”.</p>
      ) : (
        <LayoutGroup id={`math-suggest-${paneId}`}>
          <ul ref={listRef} className="math-pane__suggest-list" role="listbox">
            {items.map(({ suggestion, indices }, i) => (
              <li
                key={`${suggestion.kind}:${suggestion.name}`}
                role="option"
                aria-selected={i === index}
                data-index={i}
                className="math-pane__suggest-item"
                data-testid={`math-pane-suggest-${suggestion.name}-option`}
                onMouseMove={() => i !== index && onHover(i)}
                onClick={() => onPick(suggestion)}
              >
                {i === index && (
                  <m.span
                    layoutId="math-suggest-highlight"
                    className="math-pane__suggest-highlight"
                    transition={glide}
                  />
                )}
                <span
                  className={cn(
                    "math-pane__suggest-kind",
                    `math-pane__suggest-kind--${suggestion.kind}`,
                  )}
                >
                  {KIND_GLYPH[suggestion.kind]}
                </span>
                <span className="math-pane__suggest-name">
                  <Highlighted text={suggestion.name} indices={indices} />
                  {suggestion.kind === "function" && (
                    <span className="math-pane__suggest-parens">()</span>
                  )}
                </span>
                <span className="math-pane__suggest-detail">
                  {suggestion.detail}
                </span>
              </li>
            ))}
          </ul>
        </LayoutGroup>
      )}
      <AnimatePresence mode="wait" initial={false}>
        {selected?.description && (
          <m.div
            key={selected.name}
            className="math-pane__suggest-doc"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: exit }}
            transition={quick}
          >
            {selected.syntax && (
              <code className="math-pane__suggest-syntax">
                {selected.syntax}
              </code>
            )}
            <p className="math-pane__suggest-description">
              {selected.description}
            </p>
            {selected.example && (
              <p className="math-pane__suggest-example">
                e.g. <code>{selected.example}</code>
              </p>
            )}
          </m.div>
        )}
      </AnimatePresence>
      <div className="math-pane__suggest-footer">
        <Kbd>↑</Kbd>
        <Kbd>↓</Kbd> pick <Kbd>Enter</Kbd> insert <Kbd>Esc</Kbd> close
      </div>
    </m.div>
  );
}

const KIND_GLYPH: Record<Suggestion["kind"], string> = {
  value: "x",
  function: "ƒ",
  constant: "π",
  unit: "u",
  keyword: "→",
};

/** `text` with the fuzzy-matched characters marked. */
function Highlighted({ text, indices }: { text: string; indices: number[] }) {
  if (!indices.length) return <>{text}</>;
  const marked = new Set(indices);
  return (
    <>
      {[...text].map((ch, i) =>
        marked.has(i) ? (
          <mark key={i} className="math-pane__suggest-match">
            {ch}
          </mark>
        ) : (
          ch
        ),
      )}
    </>
  );
}

/** Side panel: the file's named values, examples to add, and tips. */
function GuidePanel({
  lineTex,
  lineStale,
  scope,
  onInsertName,
  onInsertLine,
}: {
  /** The caret line as LaTeX, typeset at the top; null hides it. */
  lineTex: string | null;
  lineStale: boolean;
  scope: ScopeEntry[];
  onInsertName: (name: string) => void;
  onInsertLine: (line: string) => void;
}) {
  return (
    <m.aside
      className="math-pane__guide"
      aria-label="Guide"
      data-testid="math-pane-guide-panel"
      initial={{ opacity: 0, x: 16 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 16, transition: exit }}
      transition={glide}
    >
      <AnimatePresence initial={false}>
        {lineTex && (
          <m.section
            key="line"
            className="math-pane__section"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0, transition: exit }}
            transition={glide}
          >
            <h3 className="math-pane__heading">This line</h3>
            <m.div
              className="math-pane__formula"
              animate={{ opacity: lineStale ? 0.4 : 1 }}
              transition={quick}
            >
              <TexView
                tex={lineTex}
                display
                data-testid="math-pane-line-formula"
              />
            </m.div>
          </m.section>
        )}
      </AnimatePresence>

      <section className="math-pane__section">
        <h3 className="math-pane__heading">Your values</h3>
        {scope.length === 0 ? (
          <p className="math-pane__hint">
            Give a number a name, like{" "}
            <code className="math-pane__code-hint">price = 20</code>, then use{" "}
            <code className="math-pane__code-hint">price</code> on any line
            below.
          </p>
        ) : (
          <>
            <p className="math-pane__hint">
              Click a name to add it where you are typing.
            </p>
            <ul className="math-pane__vars">
              <AnimatePresence initial={false}>
                {scope.map((entry) => (
                  <m.li
                    key={entry.name}
                    layout="position"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 12, transition: exit }}
                    transition={glide}
                  >
                    <button
                      type="button"
                      className="math-pane__var"
                      title={`Add ${entry.name}`}
                      data-testid={`math-pane-value-${entry.name}-button`}
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => onInsertName(entry.name)}
                    >
                      <span
                        className={cn(
                          "math-pane__var-name",
                          entry.isFunction && "math-pane__var-name--function",
                        )}
                      >
                        {entry.name}
                      </span>
                      <span className="math-pane__var-value">
                        <RollingValue value={entry.display} />
                      </span>
                    </button>
                  </m.li>
                ))}
              </AnimatePresence>
            </ul>
          </>
        )}
      </section>

      <section className="math-pane__section">
        <h3 className="math-pane__heading">Examples</h3>
        <p className="math-pane__hint">Click one to add it on a new line.</p>
        <ul className="math-pane__examples">
          {MATH_EXAMPLES.map((example, i) => (
            <li key={example.line}>
              <button
                type="button"
                className="math-pane__example"
                data-testid={`math-pane-example-${i}-button`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onInsertLine(example.line)}
              >
                <span className="math-pane__example-label">
                  {example.label}
                </span>
                <code className="math-pane__example-line">{example.line}</code>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="math-pane__section">
        <h3 className="math-pane__heading">Tips</h3>
        <ul className="math-pane__tips">
          <li className="math-pane__tip">
            <span className="math-pane__tip-keys">
              <Kbd>Ctrl</Kbd>
              <Kbd>{IS_MAC ? "S" : "Space"}</Kbd>
            </span>
            Suggest names and functions
          </li>
          <li className="math-pane__tip">Click an answer to copy it</li>
          <li className="math-pane__tip">
            <code className="math-pane__code-hint">total</code>
            adds up the lines above
          </li>
          <li className="math-pane__tip">
            <code className="math-pane__code-hint"># Title</code>
            starts a new section
          </li>
        </ul>
      </section>

      <a
        className="math-pane__credit"
        href="https://mathjs.org/docs/expressions/syntax.html"
        target="_blank"
        rel="noreferrer"
      >
        Everything you can write
        <IconExternalLink className="math-pane__icon" />
      </a>
    </m.aside>
  );
}

/** View mode: the whole file typeset with KaTeX, a block at a time. */
function MathPreview({ title, parts }: { title: string; parts: LatexPart[] }) {
  return (
    <div className="math-preview" data-testid="math-pane-preview">
      <article className="math-preview__page">
        <h1 className="math-preview__title">{title}</h1>
        {parts.length === 0 && (
          <p className="math-preview__empty">
            Nothing to show yet — write some sums in Edit mode.
          </p>
        )}
        {parts.map((part, i) => (
          <m.div
            key={i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...glide, delay: Math.min(i, 12) * 0.04 }}
          >
            {part.type === "heading" ? (
              <h2 className="math-preview__heading">{part.text}</h2>
            ) : part.type === "note" ? (
              <p className="math-preview__note">{part.text}</p>
            ) : (
              <TexView
                tex={alignedTex(part.rows)}
                display
                className="math-preview__math"
              />
            )}
          </m.div>
        ))}
      </article>
    </div>
  );
}
