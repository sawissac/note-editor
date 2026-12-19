import "@/styles/mermaid-zoom.css";

import { IconMaximize, IconZoomIn, IconZoomOut } from "@tabler/icons-react";
import * as React from "react";
import {
  type ReactZoomPanPinchRef,
  TransformComponent,
  TransformWrapper,
} from "react-zoom-pan-pinch";

import { cn } from "@/lib/cn";

/** The diagram's own size, from the SVG's viewBox (zoom 100%). */
function svgSize(svg: string) {
  const box = svg.match(
    /viewBox="(-?[\d.]+)[ ,]+(-?[\d.]+)[ ,]+(-?[\d.]+)[ ,]+(-?[\d.]+)"/,
  );
  const width = box ? Number(box[3]) : 0;
  const height = box ? Number(box[4]) : 0;
  return width > 0 && height > 0
    ? { width, height }
    : { width: 800, height: 600 };
}

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 8;
/** Room kept around the diagram when fitting it to the stage. */
const FIT_PADDING = 32;
/** Inline stage height bounds (px): the diagram's height plus padding, clamped. */
const INLINE_MIN_HEIGHT = 160;
const INLINE_MAX_HEIGHT = 448;

/**
 * Pan / zoom stage for a rendered Mermaid SVG: pinch or wheel to zoom at
 * the cursor, drag (one finger on touch) to pan, double-click / double-tap
 * to zoom in, plus a floating bar (zoom out, level / reset to 100%, zoom
 * in, fit). Opens fitted to the stage (never above 100%); the transform
 * survives re-renders of the same mount.
 *
 * @remarks
 * Status: stable — Type: display block
 *
 * Variants: `pane` fills its parent (the Mermaid pane preview). `inline`
 * sizes itself to the diagram (clamped 160–448px) for a chat reply; there a
 * plain mouse wheel keeps scrolling the chat, and only a trackpad pinch or
 * Ctrl + wheel zooms.
 *
 * Test ids: `{testId}`, `{testId}-controls`, `{testId}-out-button`,
 * `{testId}-reset-button`, `{testId}-in-button`, `{testId}-fit-button`.
 *
 * CSS block: `mermaid-zoom` (`src/styles/mermaid-zoom.css`).
 *
 * Dependencies: `react-zoom-pan-pinch`.
 *
 * @param props.svg - Mermaid's SVG output (sanitized, securityLevel "strict").
 * @param props.testId - Base test id; the controls append suffixes.
 * @param props.variant - `pane` (default) or `inline`.
 *
 * @example
 * ```tsx
 * <MermaidZoom svg={svg} testId="chat-mermaid-zoom" variant="inline" />
 * ```
 */
export function MermaidZoom({
  svg,
  testId,
  variant = "pane",
}: {
  svg: string;
  testId: string;
  variant?: "pane" | "inline";
}) {
  const zoom = React.useRef<ReactZoomPanPinchRef>(null);
  const stage = React.useRef<HTMLDivElement>(null);
  const [scale, setScale] = React.useState(1);
  const size = svgSize(svg);
  const inline = variant === "inline";

  const fit = React.useCallback(
    (animate = true) => {
      const box = stage.current?.getBoundingClientRect();
      if (!zoom.current || !box?.width || !box.height) return;
      const s = Math.max(
        MIN_ZOOM,
        Math.min(
          1,
          (box.width - FIT_PADDING * 2) / size.width,
          (box.height - FIT_PADDING * 2) / size.height,
        ),
      );
      zoom.current.centerView(s, animate ? 200 : 0);
    },
    [size.width, size.height],
  );

  // Open fitted once the stage and the zoom instance exist (the wrapper's
  // onInit fires before its ref is attached). Later renders keep the view.
  const fitted = React.useRef(false);
  React.useEffect(() => {
    if (fitted.current) return;
    const frame = requestAnimationFrame(() => {
      fitted.current = true;
      fit(false);
    });
    return () => cancelAnimationFrame(frame);
  }, [fit]);

  return (
    <div
      ref={stage}
      className={cn("mermaid-zoom", inline && "mermaid-zoom--inline")}
      style={
        inline
          ? {
              height: Math.min(
                INLINE_MAX_HEIGHT,
                Math.max(INLINE_MIN_HEIGHT, size.height + FIT_PADDING * 2),
              ),
            }
          : undefined
      }
      data-testid={testId}
    >
      <TransformWrapper
        ref={zoom}
        minScale={MIN_ZOOM}
        maxScale={MAX_ZOOM}
        limitToBounds={false}
        wheel={{ step: 0.002, wheelDisabled: inline }}
        doubleClick={{ step: 0.7 }}
        onTransform={(_, state) => setScale(state.scale)}
      >
        <TransformComponent
          wrapperClass="mermaid-zoom__viewport"
          wrapperStyle={{ width: "100%", height: "100%" }}
        >
          <div
            className="mermaid-zoom__diagram"
            style={{ width: size.width, height: size.height }}
            // Mermaid output, sanitized by securityLevel "strict".
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </TransformComponent>
      </TransformWrapper>
      <div
        className="mermaid-zoom__controls"
        role="toolbar"
        aria-label="Zoom"
        data-testid={`${testId}-controls`}
      >
        <button
          type="button"
          className="mermaid-zoom__button"
          aria-label="Zoom out"
          title="Zoom out"
          data-testid={`${testId}-out-button`}
          onClick={() => zoom.current?.zoomOut(0.25)}
        >
          <IconZoomOut />
        </button>
        <button
          type="button"
          className="mermaid-zoom__level"
          aria-label="Reset zoom to 100%"
          title="Reset to 100%"
          data-testid={`${testId}-reset-button`}
          onClick={() => zoom.current?.centerView(1, 200)}
        >
          {Math.round(scale * 100)}%
        </button>
        <button
          type="button"
          className="mermaid-zoom__button"
          aria-label="Zoom in"
          title="Zoom in"
          data-testid={`${testId}-in-button`}
          onClick={() => zoom.current?.zoomIn(0.25)}
        >
          <IconZoomIn />
        </button>
        <button
          type="button"
          className="mermaid-zoom__button"
          aria-label="Fit to view"
          title="Fit to view"
          data-testid={`${testId}-fit-button`}
          onClick={() => fit()}
        >
          <IconMaximize />
        </button>
      </div>
    </div>
  );
}
