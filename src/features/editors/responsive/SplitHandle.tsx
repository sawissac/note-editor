import * as React from "react";

import { cn } from "@/lib/cn";

/** What one arrow key press moves it by, as a share of the stage. */
const STEP = 0.02;

/**
 * Renders the divider between two sites of a split: drag it, move it with
 * the arrow keys, or double-click to make the sites equally wide.
 *
 * @remarks
 * Status: stable — Type: primitive
 *
 * State & behavior: reports positions, keeps none. Holds the pointer while
 * dragging, so it follows over the websites too.
 *
 * Accessibility: a focusable `role="separator"` with its position as value;
 * Left and Right move it by 2 %.
 *
 * Test ids: `responsive-split-<siteId>-handle`.
 *
 * CSS classes: `split-handle`, `split-handle--dragging`
 * (`src/styles/responsive-pane.css`).
 *
 * @example
 * ```tsx
 * <SplitHandle siteId="b2" at={0.5} label="app.com | docs.com" onMove={move} onEnd={save} onEven={even} />
 * ```
 */
export function SplitHandle({
  siteId,
  at,
  label,
  onMove,
  onEnd,
  onEven,
}: {
  /** The site on its right, for the test id. */
  siteId: string;
  /** Where it stands, as a share of the stage from the left. */
  at: number;
  /** Accessible name. */
  label: string;
  /**
   * Fires while it is moved, for each new position.
   * @param at - share of the stage from the left, not limited
   */
  onMove: (at: number) => void;
  /** Fires once a drag or a key press is over. */
  onEnd: () => void;
  /** Fires on a double-click. */
  onEven: () => void;
}) {
  const [dragging, setDragging] = React.useState(false);
  const end = () => {
    if (!dragging) return;
    setDragging(false);
    onEnd();
  };
  return (
    <div
      role="separator"
      tabIndex={0}
      aria-orientation="vertical"
      aria-label={label}
      aria-valuenow={Math.round(at * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
      className={cn("split-handle", dragging && "split-handle--dragging")}
      style={{ left: `${at * 100}%` }}
      data-testid={`responsive-split-${siteId}-handle`}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        setDragging(true);
      }}
      onPointerMove={(e) => {
        if (!dragging) return;
        const stage = e.currentTarget.parentElement?.getBoundingClientRect();
        if (stage?.width) onMove((e.clientX - stage.left) / stage.width);
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onDoubleClick={onEven}
      onKeyDown={(e) => {
        if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
        e.preventDefault();
        onMove(at + (e.key === "ArrowLeft" ? -STEP : STEP));
      }}
      onKeyUp={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") onEnd();
      }}
    >
      <span aria-hidden className="split-handle__grip" />
    </div>
  );
}
