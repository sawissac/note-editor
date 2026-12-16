import { IconSparkles } from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";
import { createPortal } from "react-dom";

import {
  type AskAiRequest,
  CODE_SELECTION_EVENT,
  type CodeSelection,
} from "@/lib/ask-ai";
import { exit, glide, pop, quick } from "@/lib/motion";
import { rangeReplacer, textFieldReplacer } from "@/lib/selection-replace";
import { useCoarsePointer } from "@/lib/use-media-query";

type Picked = {
  text: string;
  where?: string;
  /**
   * DOM selections: a zero-width box at the end of the selection (the line
   * the last selected character sits on). Code: the editor's own box.
   */
  rect: DOMRect;
  replace?: (text: string) => void;
  /** Code editors report their own selection; DOM selections are polled. */
  source: "dom" | "code";
};

/** Button box (px), mouse / touch — keep in step with `.ask-ai` in ask-ai.css. */
const BUTTON_SIZE = {
  fine: { width: 92, height: 28 },
  coarse: { width: 104, height: 36 },
} as const;
/**
 * Touch: room under a text selection for the end grab handle, so the button
 * clears it (iOS puts its own Copy / Look Up callout above the selection).
 */
const HANDLE_CLEARANCE = 18;
/** Gap between the selection's last line and the button, mouse. */
const LINE_GAP = 6;
/**
 * The sparkle's centre from the button's left edge (padding + half the
 * icon): the button hangs so the sparkle sits right under the selection's
 * last character.
 */
const ICON_OFFSET = 17;

/**
 * Floating "Ask AI" button at the end of text selected inside a pane: a DOM
 * selection (Markdown, Word, PDF text…) or a code editor's selection
 * (reported through {@link CODE_SELECTION_EVENT}). Clicking opens the
 * inline Ask AI panel about that text (`onAsk`).
 *
 * Text picked where it can be edited — a code editor, a Markdown note, a
 * `<textarea>`, any `contenteditable` — comes with a replacer, so the
 * panel offers "Replace selection" (see `@/lib/selection-replace`).
 * Read-only text (PDF, document previews) only gets the answer.
 *
 * The button hangs just under the selection's last character (where a
 * drag-select usually ends, so the pointer is already there), and pops in
 * with a spring; once clicked it hands its own box to the panel, which
 * grows out of it.
 *
 * Works for touch selections too: it follows `selectionchange` (plus
 * `pointerup`, when a drag-select ends), not mouse events. On a touch screen
 * the button is finger-sized and sits *below* a text selection, clear of the
 * system's own callout, and a press on it holds the current selection so the
 * tap cannot dismiss the button before it lands.
 *
 * CSS: BEM block `ask-ai` (`src/styles/ask-ai.css`).
 */
export function AskAiSelection({
  containerRef,
  onAsk,
}: {
  containerRef: React.RefObject<HTMLElement | null>;
  onAsk: (request: AskAiRequest) => void;
}) {
  const [picked, setPicked] = React.useState<Picked | null>(null);
  const onAskRef = React.useRef(onAsk);
  onAskRef.current = onAsk;
  const coarse = useCoarsePointer();
  // True from a press on the button until its click: on touch screens the
  // tap itself can collapse the selection, which must not unmount the button.
  const holdRef = React.useRef(false);

  const ask = React.useCallback(
    (
      p: {
        text: string;
        where?: string;
        rect: DOMRect;
        replace?: (t: string) => void;
      },
      button?: DOMRect,
    ) => {
      onAskRef.current({
        context: p.text,
        where: p.where ?? "selection",
        // The panel grows out of the button: its line, at the button's left.
        anchor: button
          ? new DOMRect(button.left, p.rect.top, button.width, p.rect.height)
          : p.rect,
        replace: p.replace,
      });
      holdRef.current = false;
      setPicked(null);
    },
    [],
  );

  React.useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let timer: ReturnType<typeof setTimeout> | undefined;
    // Where the last press ended: a textarea can't measure its selection,
    // so the button goes where the drag-select finished.
    let lastUp: { x: number; y: number; at: number } | null = null;
    const fromDom = (e?: Event) => {
      if (e instanceof PointerEvent && e.type === "pointerup") {
        lastUp = { x: e.clientX, y: e.clientY, at: e.timeStamp };
      }
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (holdRef.current) return;
        const field = pickedField(el);
        if (field) {
          const { selectionStart: start, selectionEnd: end } = field;
          const box = field.getBoundingClientRect();
          const up =
            lastUp && performance.now() - lastUp.at < 1500 ? lastUp : null;
          const rect =
            up &&
            up.x >= box.left &&
            up.x <= box.right &&
            up.y >= box.top &&
            up.y <= box.bottom
              ? new DOMRect(up.x, up.y - 10, 0, 20)
              : new DOMRect(box.right - 8, box.top + 8, 0, 20);
          setPicked({
            text: field.value.slice(start, end),
            rect,
            replace: textFieldReplacer(field, start, end),
            source: "dom",
          });
          return;
        }
        const sel = window.getSelection();
        const range = sel && sel.rangeCount ? sel.getRangeAt(0) : null;
        const text = sel?.toString() ?? "";
        if (
          !range ||
          sel!.isCollapsed ||
          !text.trim() ||
          !el.contains(range.commonAncestorContainer)
        ) {
          setPicked((p) => (p?.source === "dom" ? null : p));
          return;
        }
        const box = range.getBoundingClientRect();
        setPicked({
          text,
          rect:
            endCaretRect(range) ??
            new DOMRect(box.right, box.bottom - 20, 0, 20),
          // Editable text can take the answer back; read-only text can't.
          replace: rangeReplacer(range, text),
          source: "dom",
        });
      }, 150);
    };

    const fromCode = (e: Event) => {
      const detail = (e as CustomEvent<CodeSelection | null>).detail;
      if (!detail) {
        setPicked((p) => (p?.source === "code" ? null : p));
        return;
      }
      if (detail.ask) {
        ask(detail);
        return;
      }
      setPicked({ ...detail, source: "code" });
    };

    // Stale box once the page scrolls under it; DOM selections re-measure.
    const onScroll = (e: Event) => {
      if (!el.contains(e.target as Node)) return;
      setPicked((p) => (p?.source === "dom" ? null : p));
      fromDom();
    };

    document.addEventListener("selectionchange", fromDom);
    // Ending a drag-select (mouse or finger): measure the final range.
    el.addEventListener("pointerup", fromDom);
    // A textarea's selection (keyboard or mouse); `select` doesn't bubble.
    el.addEventListener("select", fromDom, true);
    el.addEventListener("keyup", fromDom);
    el.addEventListener(CODE_SELECTION_EVENT, fromCode);
    el.addEventListener("scroll", onScroll, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", fromDom);
      el.removeEventListener("pointerup", fromDom);
      el.removeEventListener("select", fromDom, true);
      el.removeEventListener("keyup", fromDom);
      el.removeEventListener(CODE_SELECTION_EVENT, fromCode);
      el.removeEventListener("scroll", onScroll, true);
    };
  }, [containerRef, ask]);

  let top = 0;
  let left = 0;
  if (picked) {
    const { width: BUTTON_WIDTH, height: BUTTON_HEIGHT } =
      BUTTON_SIZE[coarse ? "coarse" : "fine"];
    const pane = containerRef.current?.getBoundingClientRect();
    const paneBottom = pane?.bottom ?? window.innerHeight;
    // Text: just under the selection's last character (on touch, further
    // down, clear of the end grab handle); above that line when the pane
    // has no room below. Code: right after the last selected line's text,
    // on that line. Always kept inside the pane.
    const below = picked.rect.bottom + (coarse ? HANDLE_CLEARANCE : LINE_GAP);
    const rawTop =
      picked.source === "code"
        ? picked.rect.top + picked.rect.height / 2 - BUTTON_HEIGHT / 2
        : below + BUTTON_HEIGHT <= paneBottom - 4
          ? below
          : picked.rect.top - BUTTON_HEIGHT - LINE_GAP;
    const rawLeft =
      picked.source === "code"
        ? picked.rect.left + 16
        : picked.rect.right - ICON_OFFSET;
    top = Math.min(
      Math.max((pane?.top ?? 0) + 4, rawTop),
      paneBottom - BUTTON_HEIGHT - 4,
    );
    left = Math.min(
      Math.max((pane?.left ?? 0) + 4, rawLeft),
      (pane?.right ?? window.innerWidth) - BUTTON_WIDTH - 4,
    );
  }
  return createPortal(
    <AnimatePresence>
      {picked ? (
        <m.button
          key="ask-ai"
          type="button"
          className="ask-ai"
          // Pops out of the caret: grows from the sparkle's corner.
          style={{ transformOrigin: `${ICON_OFFSET}px 0px` }}
          initial={{
            top,
            left,
            opacity: 0,
            scale: 0.5,
            y: -6,
            filter: "blur(4px)",
          }}
          animate={{
            top,
            left,
            opacity: 1,
            scale: 1,
            y: 0,
            filter: "blur(0px)",
          }}
          exit={{ opacity: 0, scale: 0.85, filter: "blur(3px)" }}
          transition={{
            ...pop,
            top: glide,
            left: glide,
            opacity: quick,
            filter: quick,
          }}
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.92 }}
          title="Ask AI about the selected text"
          data-testid="ask-ai-selection-button"
          // Keep the selection (and the button) while pressing.
          onPointerDown={() => {
            holdRef.current = true;
          }}
          // Dragged off or cancelled: let the selection decide again.
          onPointerLeave={() => {
            holdRef.current = false;
          }}
          onPointerCancel={() => {
            holdRef.current = false;
          }}
          onMouseDown={(e) => e.preventDefault()}
          onClick={(e) => ask(picked, e.currentTarget.getBoundingClientRect())}
        >
          <m.span
            className="ask-ai__icon"
            aria-hidden
            initial={{ rotate: -120, scale: 0 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ ...pop, delay: 0.05 }}
          >
            <IconSparkles />
          </m.span>
          Ask AI
        </m.button>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

/**
 * A zero-width box at the end of `range`: right after its last visible
 * character, as tall as that line. Trailing whitespace and empty blocks are
 * skipped, so a triple-clicked paragraph still ends on its last word.
 * `null` when the range holds no visible text.
 */
function endCaretRect(range: Range): DOMRect | null {
  const { endContainer, endOffset } = range;
  let text: Text | null = null;
  let end = 0;
  const visible = (node: Text, upTo: number) =>
    upTo > 0 && node.data.slice(0, upTo).trim() !== "";
  if (endContainer instanceof Text && visible(endContainer, endOffset)) {
    text = endContainer;
    end = endOffset;
  } else {
    // The range ends on an element boundary (or before any text in its
    // last node): take the last text node inside it with something shown.
    const walker = document.createTreeWalker(
      range.commonAncestorContainer,
      NodeFilter.SHOW_TEXT,
    );
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const t = n as Text;
      if (!range.intersectsNode(t)) {
        if (text) break;
        continue;
      }
      if (t === endContainer) {
        if (visible(t, endOffset)) {
          text = t;
          end = endOffset;
        }
        break;
      }
      if (t.data.trim()) {
        text = t;
        end = t.data.length;
      }
    }
  }
  if (!text) return null;
  while (end > 0 && /\s/.test(text.data[end - 1]!)) end--;
  if (end === 0) return null;
  const last = document.createRange();
  last.setStart(text, end - 1);
  last.setEnd(text, end);
  const rects = last.getClientRects();
  const box = rects[rects.length - 1] ?? last.getBoundingClientRect();
  if (!box.width && !box.height) return null;
  return new DOMRect(box.right, box.top, 0, box.height);
}

/**
 * The focused `<textarea>` inside `root` with text selected in it, if any.
 * Monaco's hidden input textarea is not one: code editors report their own
 * selection.
 */
function pickedField(root: HTMLElement) {
  const field = document.activeElement;
  if (
    !(field instanceof HTMLTextAreaElement) ||
    !root.contains(field) ||
    field.readOnly ||
    field.disabled ||
    field.closest(".monaco-editor")
  ) {
    return null;
  }
  const { selectionStart: start, selectionEnd: end } = field;
  return end > start && field.value.slice(start, end).trim() ? field : null;
}
