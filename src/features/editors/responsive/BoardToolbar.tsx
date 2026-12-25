import {
  IconFocusCentered,
  IconHandStop,
  IconLayoutGrid,
  IconPointer,
  IconZoomIn,
  IconZoomOut,
} from "@tabler/icons-react";
import { useReactFlow, useViewport } from "@xyflow/react";
import { m } from "motion/react";
import * as React from "react";

import { NumberPop } from "@/components/craft/number-pop";
import { ToolTip } from "@/features/editors/responsive/ToolTip";
import { cn } from "@/lib/cn";
import { glide } from "@/lib/motion";

/**
 * - `use` — the pointer works the websites.
 * - `move` — websites ignore it, so a screen can be dragged by its page and
 *   the wheel zooms everywhere.
 */
export type BoardTool = "use" | "move";

/** How far the board zooms, out and in. */
export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 2;
const ZOOM_MS = 220;

const TOOLS = [
  { id: "use", label: "Use the sites", keys: "V", icon: IconPointer },
  { id: "move", label: "Move screens", keys: "H", icon: IconHandStop },
] as const;

/**
 * Renders the bar at the foot of a site's board: Use or Move, zoom, fit all
 * and tidy up.
 *
 * @remarks
 * Status: stable — Type: composite
 *
 * State & behavior: reads and changes the zoom of the React Flow around it.
 * The mark behind the tool in use slides between the two. Memoised, so it is
 * not measured (and set trailing) while its board is moved by a divider.
 *
 * Accessibility: `role="toolbar"`; the tools carry `aria-pressed`.
 *
 * Test ids: `responsive-site-<siteId>-toolbar`, `…-use-button`,
 * `…-move-button`, `…-zoom-out-button`, `…-zoom-reset-button`,
 * `…-zoom-in-button`, `…-fit-button`, `…-tidy-button`.
 *
 * CSS classes: `responsive-tools` (`src/styles/responsive-pane.css`).
 *
 * @example
 * ```tsx
 * <BoardToolbar
 *   siteId="a1"
 *   tool={tool}
 *   onTool={setTool}
 *   onZoom={release}
 *   onFit={fit}
 *   onTidy={tidy}
 * />
 * ```
 */
export const BoardToolbar = React.memo(function BoardToolbar({
  siteId,
  tool,
  onTool,
  onZoom,
  onFit,
  onTidy,
}: {
  /** Id of the site, for the test ids. */
  siteId: string;
  /** The tool in use. */
  tool: BoardTool;
  /** Fires when a tool is pressed, also the one already in use. */
  onTool: (tool: BoardTool) => void;
  /** Fires just before one of the three zoom buttons changes the zoom. */
  onZoom: () => void;
  /** Fires on "Fit all screens". */
  onFit: () => void;
  /** Fires on "Tidy up". */
  onTidy: () => void;
}) {
  const flow = useReactFlow();
  const { zoom } = useViewport();
  const percent = Math.round(zoom * 100);
  const markId = React.useId();
  const testId = `responsive-site-${siteId}`;

  return (
    <div
      className="responsive-tools"
      role="toolbar"
      aria-label="Board"
      data-testid={`${testId}-toolbar`}
    >
      {TOOLS.map(({ id, label, keys, icon: Icon }) => (
        <ToolTip key={id} label={label} keys={keys}>
          <button
            type="button"
            className={cn(
              "responsive-tools__button",
              tool === id && "responsive-tools__button--on",
            )}
            aria-label={label}
            aria-pressed={tool === id}
            data-testid={`${testId}-${id}-button`}
            onClick={() => onTool(id)}
          >
            {tool === id ? (
              <m.span
                aria-hidden
                layoutId={markId}
                className="responsive-tools__mark"
                transition={glide}
              />
            ) : null}
            <Icon aria-hidden className="responsive-tools__icon" />
          </button>
        </ToolTip>
      ))}
      <span aria-hidden className="responsive-tools__divider" />
      <span className="responsive-tools__zoom" onClickCapture={onZoom}>
        <ToolTip label="Zoom out">
          <button
            type="button"
            className="responsive-tools__button"
            aria-label="Zoom out"
            data-testid={`${testId}-zoom-out-button`}
            disabled={zoom <= MIN_ZOOM + 0.001}
            onClick={() => void flow.zoomOut({ duration: ZOOM_MS })}
          >
            <IconZoomOut aria-hidden className="responsive-tools__icon" />
          </button>
        </ToolTip>
        <ToolTip label="Reset to 100%">
          <button
            type="button"
            className="responsive-tools__level"
            aria-label={`Zoom ${percent}%, reset to 100%`}
            data-testid={`${testId}-zoom-reset-button`}
            onClick={() => void flow.zoomTo(1, { duration: ZOOM_MS })}
          >
            <NumberPop value={percent} format={(n) => `${n}%`} />
          </button>
        </ToolTip>
        <ToolTip label="Zoom in">
          <button
            type="button"
            className="responsive-tools__button"
            aria-label="Zoom in"
            data-testid={`${testId}-zoom-in-button`}
            disabled={zoom >= MAX_ZOOM - 0.001}
            onClick={() => void flow.zoomIn({ duration: ZOOM_MS })}
          >
            <IconZoomIn aria-hidden className="responsive-tools__icon" />
          </button>
        </ToolTip>
        <span aria-hidden className="responsive-tools__divider" />
      </span>
      <ToolTip label="Fit all screens" keys="F">
        <button
          type="button"
          className="responsive-tools__button"
          aria-label="Fit all screens"
          data-testid={`${testId}-fit-button`}
          onClick={onFit}
        >
          <IconFocusCentered aria-hidden className="responsive-tools__icon" />
        </button>
      </ToolTip>
      <ToolTip label="Tidy up">
        <button
          type="button"
          className="responsive-tools__button"
          aria-label="Tidy up"
          data-testid={`${testId}-tidy-button`}
          onClick={onTidy}
        >
          <IconLayoutGrid aria-hidden className="responsive-tools__icon" />
        </button>
      </ToolTip>
    </div>
  );
});
