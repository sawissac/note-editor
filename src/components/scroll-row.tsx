import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { AnimatePresence } from "motion/react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Unfold } from "@/components/unfold";
import { cn } from "@/lib/cn";
import { DURATION, EASE_STANDARD } from "@/lib/motion";

/** Same unhurried fold as the tab strip's arrows. */
const ARROW_FOLD = { duration: DURATION.slow, ease: EASE_STANDARD };

/** 2px slack: HiDPI scroll offsets are fractional, widths are rounded. */
const SLACK = 2;

/**
 * A single row of controls (a toolbar) that never wraps: when it is wider
 * than its box it scrolls sideways, like the file tab strip.
 *
 * - Each end with controls hidden past it fades out and gets an arrow
 *   button beside the row (scrolls by most of its width). Arrows fold in
 *   and out, taking their own space so they never cover a control.
 * - The vertical mouse wheel scrolls it sideways; trackpad swipes and
 *   keyboard focus (the browser scrolls a focused control into view) work
 *   as usual. No scrollbar is drawn.
 * - Content size changes (a control appearing, a label changing) re-check
 *   the ends.
 *
 * Arrows are a mouse affordance (`tabIndex={-1}`); keyboard users Tab
 * through the controls, which scrolls them into view.
 *
 * @param props.className - Classes on the outer row (its size and place in
 *   the parent: e.g. `flex-1 min-w-0`).
 * @param props.contentClassName - Classes on the inner strip that holds the
 *   controls (gap, padding).
 * @param props.align - `"end"` keeps controls right-aligned while they fit
 *   (they still scroll from the start once they overflow).
 * @param props.label - Accessible name for the scroll arrows' subject,
 *   e.g. "toolbar" → "Scroll toolbar left".
 * @param props.contentRef - Ref to the inner strip (e.g. a portal target).
 * @param props.testId - `data-testid` prefix: `<id>`, `<id>-scroll-left-button`,
 *   `<id>-scroll-right-button`.
 *
 * Styles: BEM block `scroll-row` (`src/styles/scroll-row.css`).
 *
 * @example
 * ```tsx
 * <ScrollRow className="flex-1" contentClassName="gap-2 px-3" label="toolbar">
 *   <ToolbarGroup>…</ToolbarGroup>
 * </ScrollRow>
 * ```
 */
export function ScrollRow({
  className,
  contentClassName,
  align = "start",
  label = "toolbar",
  contentRef,
  testId,
  children,
}: {
  className?: string;
  contentClassName?: string;
  align?: "start" | "end";
  label?: string;
  contentRef?: React.Ref<HTMLDivElement>;
  testId?: string;
  children?: React.ReactNode;
}) {
  const viewportRef = React.useRef<HTMLDivElement>(null);
  const innerRef = React.useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = React.useState({ start: false, end: false });
  // Scrolled all the way to the end (and not also at the start).
  const atEndRef = React.useRef(false);

  const measure = React.useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const hidden = el.scrollWidth - el.clientWidth - el.scrollLeft;
    const start = el.scrollLeft > SLACK;
    const end = hidden > SLACK;
    atEndRef.current = start && !end;
    setOverflow((prev) =>
      prev.start === start && prev.end === end ? prev : { start, end },
    );
  }, []);

  React.useEffect(() => {
    const el = viewportRef.current;
    const inner = innerRef.current;
    if (!el || !inner) return;
    // React's onWheel is passive, so preventDefault needs a native listener.
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth - el.clientWidth <= SLACK) return;
      // A horizontal swipe already scrolls natively.
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY) || !e.deltaY) return;
      e.preventDefault();
      // Lines (Firefox) → pixels.
      el.scrollLeft += e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
    };
    // Resized (often an arrow folding in or out beside it): if it was
    // scrolled to the end, keep it pinned there so the end arrow does not
    // flicker back.
    const onResize = () => {
      if (atEndRef.current) el.scrollLeft = el.scrollWidth;
      measure();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    const observer = new ResizeObserver(onResize);
    observer.observe(el);
    observer.observe(inner);
    return () => {
      el.removeEventListener("wheel", onWheel);
      observer.disconnect();
    };
  }, [measure]);

  const scrollBy = (direction: -1 | 1) => {
    const el = viewportRef.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({
      left: direction * el.clientWidth * 0.8,
      behavior: reduce ? "auto" : "smooth",
    });
  };

  const setInner = React.useCallback(
    (node: HTMLDivElement | null) => {
      innerRef.current = node;
      if (typeof contentRef === "function") contentRef(node);
      else if (contentRef) {
        (contentRef as React.RefObject<HTMLDivElement | null>).current = node;
      }
    },
    [contentRef],
  );

  return (
    <div className={cn("scroll-row", className)} data-testid={testId}>
      <AnimatePresence initial={false}>
        {overflow.start ? (
          <ScrollRowArrow
            key="start"
            side="start"
            label={label}
            testId={testId}
            onScroll={() => scrollBy(-1)}
          />
        ) : null}
      </AnimatePresence>
      <div
        ref={viewportRef}
        onScroll={measure}
        className={cn(
          "scroll-row__viewport",
          overflow.start && "scroll-row__viewport--fade-start",
          overflow.end && "scroll-row__viewport--fade-end",
        )}
      >
        <div
          ref={setInner}
          className={cn(
            "scroll-row__content",
            align === "end" && "scroll-row__content--end",
            contentClassName,
          )}
        >
          {children}
        </div>
      </div>
      <AnimatePresence initial={false}>
        {overflow.end ? (
          <ScrollRowArrow
            key="end"
            side="end"
            label={label}
            testId={testId}
            onScroll={() => scrollBy(1)}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

/** Arrow beside one end of the row, mounted only while that end overflows. */
function ScrollRowArrow({
  side,
  label,
  testId,
  onScroll,
}: {
  side: "start" | "end";
  label: string;
  testId?: string;
  onScroll: () => void;
}) {
  const Icon = side === "start" ? IconChevronLeft : IconChevronRight;
  const text = `Scroll ${label} ${side === "start" ? "left" : "right"}`;
  return (
    <Unfold
      className="scroll-row__arrow-slot"
      initial={{ width: 0, opacity: 0 }}
      animate={{ width: "auto", opacity: 1 }}
      exit={{ width: 0, opacity: 0, pointerEvents: "none" }}
      transition={ARROW_FOLD}
    >
      <div
        className={cn(
          "scroll-row__arrow-column",
          `scroll-row__arrow-column--${side}`,
        )}
      >
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          tabIndex={-1}
          aria-label={text}
          title={text}
          data-testid={
            testId
              ? `${testId}-scroll-${side === "start" ? "left" : "right"}-button`
              : undefined
          }
          className="scroll-row__arrow"
          onClick={onScroll}
        >
          <Icon aria-hidden className="scroll-row__arrow-icon" />
        </Button>
      </div>
    </Unfold>
  );
}
