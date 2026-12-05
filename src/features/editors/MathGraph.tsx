import "mafs/core.css";
import "@/styles/math-graph.css";
import {
  IconAlertTriangle,
  IconCursorText,
  IconEye,
  IconEyeOff,
  IconFocusCentered,
  IconHandMove,
  IconPlus,
  IconZoomIn,
} from "@tabler/icons-react";
import {
  Coordinates,
  Line,
  Mafs,
  MovablePoint,
  Plot,
  Point,
  Text,
  useTransformContext,
} from "mafs";
import { AnimatePresence, m, useReducedMotion } from "motion/react";
import * as React from "react";

import { TexView } from "@/components/tex-view";
import { cn } from "@/lib/cn";
import { EASE_STANDARD, enter, exit, glide, quick } from "@/lib/motion";

/** One curve as the graph draws it. */
export type GraphSeries = {
  /** Stable across edits (the line's id). */
  key: string;
  /** 0-based line that defines it. */
  line: number;
  /** The line as written, for titles. */
  label: string;
  /** The line as LaTeX for the legend, when it parses. */
  tex: string | null;
  color: string;
  fn: (x: number) => number;
  hidden: boolean;
};

/**
 * Lines you can add from the empty graph, each with the window its
 * preview is drawn in and a one-line note on what to look for.
 */
const STARTERS = [
  {
    line: "sin(x)",
    name: "Wave",
    note: "repeats every 2π",
    fn: Math.sin,
    x: [-7, 7],
    y: [-1.8, 1.8],
  },
  {
    line: "x^2 - 4",
    name: "Parabola",
    note: "crosses zero at x = ±2",
    fn: (x: number) => x * x - 4,
    x: [-4, 4],
    y: [-6, 13],
  },
  {
    line: "f(x) = 2x + 1",
    name: "Named line",
    note: "reuse it as f(3) further down",
    fn: (x: number) => 2 * x + 1,
    x: [-4, 4],
    y: [-8, 10],
  },
  {
    line: "e^(-x^2)",
    name: "Bell curve",
    note: "peaks at 1 when x = 0",
    fn: (x: number) => Math.exp(-x * x),
    x: [-3, 3],
    y: [-0.35, 1.35],
  },
] as const;

/** Adaptive sampling depth: 2^11 points at most per curve and frame. */
const MIN_DEPTH = 6;
const MAX_DEPTH = 11;
/** x range a fresh view shows, and searches for roots. */
const X_RANGE: [number, number] = [-8, 8];

const finite = (y: number) => Number.isFinite(y);

/** One call slower than this marks a curve too slow to draw (it would freeze panning). */
const SLOW_MS = 30;
/** Values past this are treated as off the chart (keeps SVG paths sane near poles). */
const HUGE = 1e12;

type Guarded = GraphSeries & {
  /** Stopped: one evaluation took longer than {@link SLOW_MS}. */
  slow: boolean;
  /** No real value anywhere on the starting range. */
  empty: boolean;
};

/**
 * The series with every `fn` made safe to sample: errors and huge values
 * become gaps (NaN), and a curve whose single evaluation takes longer than
 * {@link SLOW_MS} is switched off and flagged rather than freezing the page.
 */
function useGuardedSeries(series: GraphSeries[]): Guarded[] {
  const slowFns = React.useRef(new WeakSet<GraphSeries["fn"]>());
  const [tick, bump] = React.useReducer((n: number) => n + 1, 0);
  return React.useMemo(
    () =>
      series.map((s) => {
        const raw = s.fn;
        if (slowFns.current.has(raw)) {
          return { ...s, fn: () => NaN, slow: true, empty: false };
        }
        let flagged = false;
        const fn = (x: number) => {
          if (flagged) return NaN;
          const t0 = performance.now();
          let y: number;
          try {
            y = raw(x);
          } catch {
            y = NaN;
          }
          if (performance.now() - t0 > SLOW_MS) {
            flagged = true;
            slowFns.current.add(raw);
            // Mafs samples during render: report after it.
            queueMicrotask(bump);
            return NaN;
          }
          return Number.isFinite(y) && Math.abs(y) < HUGE ? y : NaN;
        };
        let empty = true;
        for (let i = 0; i <= 48 && empty && !flagged; i++) {
          if (finite(fn(X_RANGE[0] + ((X_RANGE[1] - X_RANGE[0]) * i) / 48))) {
            empty = false;
          }
        }
        return { ...s, fn, slow: flagged, empty: empty && !flagged };
      }),
    // `tick` re-runs this once a curve is caught being slow.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [series, tick],
  );
}

/**
 * A y range that frames the visible curves over {@link X_RANGE}: the middle
 * 90% of their values (so a pole does not flatten everything), padded,
 * always including the x axis.
 */
function fitY(series: GraphSeries[]): [number, number] {
  const ys: number[] = [];
  for (const s of series) {
    if (s.hidden) continue;
    for (let i = 0; i <= 200; i++) {
      const x = X_RANGE[0] + ((X_RANGE[1] - X_RANGE[0]) * i) / 200;
      const y = s.fn(x);
      if (finite(y)) ys.push(y);
    }
  }
  if (ys.length < 2) return [-5, 5];
  ys.sort((a, b) => a - b);
  let lo = Math.min(0, ys[Math.floor(ys.length * 0.05)]);
  let hi = Math.max(0, ys[Math.ceil(ys.length * 0.95) - 1]);
  if (hi - lo < 1e-9) {
    lo -= 1;
    hi += 1;
  }
  const pad = (hi - lo) * 0.15;
  return [lo - pad, hi + pad];
}

/** Where `fn` crosses zero on {@link X_RANGE} (bisection), at most `limit`. */
function rootsOf(fn: (x: number) => number, limit = 6): number[] {
  const roots: number[] = [];
  const steps = 400;
  const [a, b] = X_RANGE;
  let px = a;
  let py = fn(a);
  for (let i = 1; i <= steps && roots.length < limit; i++) {
    const x = a + ((b - a) * i) / steps;
    const y = fn(x);
    if (finite(py) && finite(y)) {
      if (py === 0) roots.push(px);
      else if (Math.sign(py) !== Math.sign(y) && y !== 0) {
        let lo = px;
        let hi = x;
        let flo = py;
        for (let k = 0; k < 40; k++) {
          const mid = (lo + hi) / 2;
          const fm = fn(mid);
          if (!finite(fm)) break;
          if (Math.sign(fm) === Math.sign(flo)) {
            lo = mid;
            flo = fm;
          } else hi = mid;
        }
        const root = (lo + hi) / 2;
        // A sign flip across a pole (tan, 1/x) is not a root.
        if (
          Math.abs(fn(root)) <
          1e-6 * Math.max(1, Math.abs(py), Math.abs(y))
        ) {
          roots.push(root);
        }
      }
    }
    px = x;
    py = y;
  }
  return roots;
}

function round(n: number) {
  const r = Math.round(n * 1000) / 1000;
  return Object.is(r, -0) ? "0" : String(r);
}

/** Width and height of the element `ref` points at, kept current. */
function useSize<T extends HTMLElement>() {
  const ref = React.useRef<T>(null);
  const [size, setSize] = React.useState({ width: 0, height: 0 });
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      const width = Math.floor(entry.contentRect.width);
      const height = Math.floor(entry.contentRect.height);
      setSize((s) =>
        s.width === width && s.height === height ? s : { width, height },
      );
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

/** The 1-2-5 number (1, 2, 5, 10, 20, …) nearest `n` on a log scale. */
function nearestNice(n: number) {
  const power = 10 ** Math.floor(Math.log10(n));
  let best = power;
  for (const m of [1, 2, 5, 10]) {
    if (Math.abs(Math.log((power * m) / n)) < Math.abs(Math.log(best / n))) {
      best = power * m;
    }
  }
  return best;
}

/**
 * Stretches `y` (about its middle) so one y grid step is a 1-2-5 multiple of
 * one x grid step at the same pixel length — square grid boxes with round
 * labels on both axes. The x axis stays in view.
 */
function squareY(
  y: [number, number],
  width: number,
  height: number,
): [number, number] {
  const xSpan = X_RANGE[1] - X_RANGE[0];
  if (width <= 0 || height <= 0) return y;
  // y units per x unit, at equal pixel lengths.
  const ratio = nearestNice((y[1] - y[0]) / height / (xSpan / width));
  const span = (ratio * xSpan * height) / width;
  let lo = (y[0] + y[1]) / 2 - span / 2;
  if (lo > 0) lo = -span * 0.05;
  else if (lo + span < 0) lo = -span * 0.95;
  return [lo, lo + span];
}

/**
 * The `.math` graph: every curve in the file drawn with Mafs. Drag to pan,
 * scroll or pinch to zoom. The highlighted curve (the caret's line, or the
 * legend entry under the pointer) is drawn bolder with the others faded; it
 * carries a point you can slide along it — its coordinates follow, with
 * guide lines to both axes — and its roots and y-intercept are marked.
 * Curves draw themselves in when they appear. The legend toggles a curve
 * (eye) or jumps to its line (label).
 *
 * Test ids: `math-graph`, `math-graph-canvas`, `math-graph-fit-button`,
 * `math-graph-legend`, `math-graph-curve-<line>-button`,
 * `math-graph-toggle-<line>-button`, `math-graph-starter-<index>-button`.
 *
 * CSS block: `math-graph` (`src/styles/math-graph.css`).
 */
export default function MathGraph({
  series,
  activeKey,
  onActivate,
  onToggle,
  onPickLine,
  onInsertLine,
}: {
  series: GraphSeries[];
  /** The caret line's curve. */
  activeKey: string | null;
  onActivate?: (key: string | null) => void;
  onToggle?: (key: string) => void;
  onPickLine?: (line: number) => void;
  onInsertLine?: (line: string) => void;
}) {
  const guarded = useGuardedSeries(series);
  const [stageRef, { width, height }] = useSize<HTMLDivElement>();
  const sized = width > 0 && height > 0;
  const [hoverKey, setHoverKey] = React.useState<string | null>(null);
  // Bumped by "Fit": remounts Mafs on a freshly fitted view.
  const [fitCount, setFitCount] = React.useState(0);
  const visible = guarded.filter((s) => !s.hidden && !s.slow);
  const focusKey = hoverKey ?? activeKey;
  const focus = visible.find((s) => s.key === focusKey) ?? null;

  const view = React.useMemo(
    () => ({
      x: X_RANGE,
      y: squareY(fitY(guarded), width, height),
      padding: 0,
    }),
    // Fitted on mount (once the stage is measured) and on "Fit" only, so
    // editing or resizing never yanks the view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fitCount, sized],
  );

  return (
    <div className="math-graph" data-testid="math-graph">
      <div
        ref={stageRef}
        className="math-graph__stage"
        data-testid="math-graph-canvas"
      >
        {series.length === 0 ? (
          <EmptyGraph onInsertLine={onInsertLine} />
        ) : (
          sized && (
            <Mafs
              key={fitCount}
              height={height}
              pan
              zoom={{ min: 0.05, max: 40 }}
              viewBox={view}
              preserveAspectRatio={false}
            >
              <AdaptiveAxes />
              {visible.map((s) => {
                const dim = focus !== null && s.key !== focus.key;
                return (
                  <Plot.OfX
                    key={s.key}
                    y={s.fn}
                    color={s.color}
                    weight={s.key === focus?.key ? 3.5 : 2.25}
                    opacity={dim ? 0.28 : 1}
                    minSamplingDepth={MIN_DEPTH}
                    maxSamplingDepth={MAX_DEPTH}
                    svgPathProps={{ className: "math-graph__curve" }}
                  />
                );
              })}
              {focus && <Landmarks key={`marks:${focus.key}`} series={focus} />}
              {focus && <Tracer key={`trace:${focus.key}`} series={focus} />}
            </Mafs>
          )
        )}
        {series.length > 0 && (
          <div className="math-graph__tools">
            <span className="math-graph__hint">
              Drag to move · scroll to zoom
            </span>
            <button
              type="button"
              className="math-graph__tool"
              title="Fit the curves in view"
              data-testid="math-graph-fit-button"
              onClick={() => setFitCount((n) => n + 1)}
            >
              <IconFocusCentered className="math-graph__icon" />
              Fit
            </button>
          </div>
        )}
      </div>

      {series.length > 0 && (
        <ul className="math-graph__legend" data-testid="math-graph-legend">
          <AnimatePresence initial={false}>
            {guarded.map((s) => (
              <m.li
                key={s.key}
                layout="position"
                className={cn(
                  "math-graph__entry",
                  s.key === focusKey && "math-graph__entry--active",
                  s.hidden && "math-graph__entry--hidden",
                )}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, x: 12, transition: exit }}
                transition={glide}
                onMouseEnter={() => {
                  setHoverKey(s.key);
                  onActivate?.(s.key);
                }}
                onMouseLeave={() => {
                  setHoverKey(null);
                  onActivate?.(null);
                }}
              >
                <button
                  type="button"
                  className="math-graph__swatch-button"
                  title={s.hidden ? "Show this curve" : "Hide this curve"}
                  aria-pressed={!s.hidden}
                  data-testid={`math-graph-toggle-${s.line}-button`}
                  onClick={() => onToggle?.(s.key)}
                >
                  <m.span
                    className="math-graph__swatch"
                    style={{ backgroundColor: s.color }}
                    animate={{ scale: s.hidden ? 0.6 : 1 }}
                    transition={quick}
                  />
                  {s.hidden ? (
                    <IconEyeOff className="math-graph__icon" />
                  ) : (
                    <IconEye className="math-graph__icon" />
                  )}
                </button>
                <button
                  type="button"
                  className="math-graph__label"
                  title={`Go to line ${s.line + 1}: ${s.label}`}
                  data-testid={`math-graph-curve-${s.line}-button`}
                  onClick={() => onPickLine?.(s.line)}
                >
                  {s.tex ? (
                    <TexView tex={s.tex} />
                  ) : (
                    <code className="math-graph__code">{s.label}</code>
                  )}
                </button>
                {(s.slow || s.empty) && (
                  <span
                    className="math-graph__note"
                    title={
                      s.slow
                        ? "One point took too long to work out, so this curve is not drawn"
                        : "Every point from −8 to 8 is undefined or not a real number"
                    }
                  >
                    <IconAlertTriangle className="math-graph__icon" />
                    {s.slow ? "Too slow to draw" : "No real values"}
                  </span>
                )}
              </m.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}

/** 1, 2 or 5 × 10ⁿ: the smallest such step at least `min` wide. */
function niceStep(min: number) {
  const power = 10 ** Math.floor(Math.log10(min));
  for (const m of [1, 2, 5, 10]) if (power * m >= min) return power * m;
  return power * 10;
}

/** A grid label: `0.25`, `1000`, `1e+6`, without float noise. */
function axisLabel(n: number) {
  if (Math.abs(n) < 1e-12) return "";
  const abs = Math.abs(n);
  if (abs >= 1e6 || abs < 1e-3) return n.toExponential(0);
  return String(Number(n.toPrecision(6)));
}

/**
 * A square grid that stays readable at any zoom: the x step is re-picked
 * (1-2-5 steps) so lines sit at least ~48px apart, and the y step covers
 * the same pixel length, so every box is square. The fitted view makes
 * that y step a round number too (see {@link squareY}); zoom scales both
 * axes alike, so it stays round.
 */
function AdaptiveAxes() {
  const { viewTransform } = useTransformContext();
  const sx = Math.max(1e-9, Math.abs(viewTransform[0]));
  const sy = Math.max(1e-9, Math.abs(viewTransform[4]));
  const xStep = niceStep(48 / sx);
  const yStep = (xStep * sx) / sy;
  return (
    <Coordinates.Cartesian
      xAxis={{ lines: xStep, labels: axisLabel }}
      yAxis={{ lines: yStep, labels: axisLabel }}
      subdivisions={2}
    />
  );
}

/** A point that slides along the curve, with its coordinates and guides. */
function Tracer({ series }: { series: GraphSeries }) {
  const start = React.useMemo(() => {
    for (const x of [1, 0.5, 2, -1, 0, 3, -2]) {
      if (finite(series.fn(x))) return x;
    }
    return 0;
  }, [series]);
  const [x, setX] = React.useState(start);
  // Controlled, so the point stays on the curve when its formula changes.
  const fy = series.fn(x);
  const pinned = finite(fy);
  const y = pinned ? fy : 0;
  return (
    <>
      {pinned && (
        <>
          <Line.Segment
            point1={[x, 0]}
            point2={[x, y]}
            color={series.color}
            opacity={0.35}
            weight={1}
          />
          <Line.Segment
            point1={[0, y]}
            point2={[x, y]}
            color={series.color}
            opacity={0.35}
            weight={1}
          />
          <Text
            x={x}
            y={y}
            attach="ne"
            attachDistance={16}
            size={13}
            color={series.color}
          >
            ({round(x)}, {round(y)})
          </Text>
        </>
      )}
      <MovablePoint
        point={[x, y]}
        color={series.color}
        constrain={([px, py]) => {
          const cy = series.fn(px);
          return [px, finite(cy) ? cy : py];
        }}
        onMove={([px]) => setX(px)}
      />
    </>
  );
}

/** Roots and the y-intercept of the focused curve, as small labelled dots. */
function Landmarks({ series }: { series: GraphSeries }) {
  const roots = React.useMemo(() => rootsOf(series.fn), [series]);
  const y0 = series.fn(0);
  return (
    <>
      {roots.map((r) => (
        <React.Fragment key={`r${r}`}>
          <Point x={r} y={0} color={series.color} opacity={0.9} />
          {roots.length <= 4 && (
            <Text
              x={r}
              y={0}
              attach="s"
              attachDistance={14}
              size={11}
              color={series.color}
            >
              {round(r)}
            </Text>
          )}
        </React.Fragment>
      ))}
      {finite(y0) && !roots.some((r) => Math.abs(r) < 1e-9) && (
        <>
          <Point x={0} y={y0} color={series.color} opacity={0.9} />
          <Text
            x={0}
            y={y0}
            attach="w"
            attachDistance={12}
            size={11}
            color={series.color}
          >
            {round(y0)}
          </Text>
        </>
      )}
    </>
  );
}

/** Preview box (SVG units) and the inset the curve keeps from its edges. */
const PREVIEW_W = 200;
const PREVIEW_H = 96;
const PREVIEW_PAD = 8;
const PREVIEW_SAMPLES = 64;
/** How long each example stays in the preview before the next draws in. */
const CYCLE_MS = 3600;
/** One left-to-right sweep of the preview curve, in seconds. */
const DRAW_S = 1.2;

type Starter = (typeof STARTERS)[number];

/** A starter's preview: its path, where its axes sit, and the tracer's stops. */
function previewOf(starter: Starter) {
  const [x0, x1] = starter.x;
  const [y0, y1] = starter.y;
  const sx = (x: number) =>
    PREVIEW_PAD + ((x - x0) / (x1 - x0)) * (PREVIEW_W - 2 * PREVIEW_PAD);
  const sy = (y: number) =>
    PREVIEW_H -
    PREVIEW_PAD -
    ((y - y0) / (y1 - y0)) * (PREVIEW_H - 2 * PREVIEW_PAD);
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 0; i <= PREVIEW_SAMPLES; i++) {
    const x = x0 + ((x1 - x0) * i) / PREVIEW_SAMPLES;
    xs.push(sx(x));
    ys.push(Math.min(PREVIEW_H + 16, Math.max(-16, sy(starter.fn(x)))));
  }
  const d = xs
    .map((x, i) => `${i ? "L" : "M"}${x.toFixed(1)} ${ys[i].toFixed(1)}`)
    .join(" ");
  return { d, xs, ys, originX: sx(0), originY: sy(0) };
}

const PREVIEWS = STARTERS.map(previewOf);

/** Faint grid behind the preview curve, every 20 units. */
const GRID_X = Array.from(
  { length: PREVIEW_W / 20 - 1 },
  (_, i) => (i + 1) * 20,
);
const GRID_Y = Array.from(
  { length: Math.floor(PREVIEW_H / 20) },
  (_, i) => (i + 1) * 20 - 4,
);

/** Staggered entrance for the empty state's rows. */
const rise = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: enter },
};
const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.05 } },
};

/**
 * No curves yet. A small live preview cycles through the starter lines —
 * the curve sweeps in with a tracing dot while its axes glide to the new
 * origin — so the pane shows what it does before anything is typed.
 * Hovering or focusing a starter pins its preview; clicking adds the line.
 * With reduced motion the preview holds still and only changes on hover.
 */
function EmptyGraph({
  onInsertLine,
}: {
  onInsertLine?: (line: string) => void;
}) {
  const reduce = useReducedMotion() ?? false;
  const uid = React.useId().replace(/[^a-zA-Z0-9-]/g, "");
  const [auto, setAuto] = React.useState(0);
  const [pinned, setPinned] = React.useState<number | null>(null);
  const shown = pinned ?? auto;
  const starter = STARTERS[shown];
  const preview = PREVIEWS[shown];

  React.useEffect(() => {
    if (reduce || pinned !== null) return;
    const id = window.setInterval(
      () => setAuto((n) => (n + 1) % STARTERS.length),
      CYCLE_MS,
    );
    return () => window.clearInterval(id);
  }, [reduce, pinned]);

  const pin = (i: number) => {
    setPinned(i);
    setAuto(i);
  };

  return (
    <m.div
      className="math-graph__empty"
      data-testid="math-graph-empty"
      variants={stagger}
      initial="hidden"
      animate="show"
    >
      <m.figure
        className="math-graph__preview"
        data-testid="math-graph-preview"
        variants={rise}
      >
        <svg
          className="math-graph__preview-svg"
          viewBox={`0 0 ${PREVIEW_W} ${PREVIEW_H}`}
          aria-hidden
        >
          <defs>
            <clipPath id={`${uid}-sweep`}>
              <m.rect
                key={shown}
                x={0}
                y={-20}
                height={PREVIEW_H + 40}
                initial={{ width: reduce ? PREVIEW_W : 0 }}
                animate={{ width: PREVIEW_W }}
                transition={{ duration: reduce ? 0 : DRAW_S, ease: "linear" }}
              />
            </clipPath>
          </defs>
          {GRID_X.map((x) => (
            <line
              key={`gx${x}`}
              className="math-graph__preview-grid"
              x1={x}
              x2={x}
              y1={0}
              y2={PREVIEW_H}
            />
          ))}
          {GRID_Y.map((y) => (
            <line
              key={`gy${y}`}
              className="math-graph__preview-grid"
              x1={0}
              x2={PREVIEW_W}
              y1={y}
              y2={y}
            />
          ))}
          <m.line
            className="math-graph__preview-axis"
            x1={0}
            x2={PREVIEW_W}
            initial={false}
            animate={{ y1: preview.originY, y2: preview.originY }}
            transition={glide}
          />
          <m.line
            className="math-graph__preview-axis"
            y1={0}
            y2={PREVIEW_H}
            initial={false}
            animate={{ x1: preview.originX, x2: preview.originX }}
            transition={glide}
          />
          <AnimatePresence initial={false}>
            <m.path
              key={shown}
              className="math-graph__preview-curve"
              d={preview.d}
              clipPath={`url(#${uid}-sweep)`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: exit }}
              transition={quick}
            />
          </AnimatePresence>
          {!reduce && (
            <m.circle
              key={`dot${shown}`}
              className="math-graph__preview-dot"
              r={3.5}
              initial={{ cx: preview.xs[0], cy: preview.ys[0], opacity: 0 }}
              animate={{
                cx: preview.xs,
                cy: preview.ys,
                opacity: [0, 1, 1, 0],
              }}
              transition={{
                cx: { duration: DRAW_S, ease: "linear" },
                cy: { duration: DRAW_S, ease: "linear" },
                opacity: {
                  duration: DRAW_S + 0.3,
                  times: [0, 0.08, 0.8, 1],
                  ease: EASE_STANDARD,
                },
              }}
            />
          )}
        </svg>
        <figcaption className="math-graph__preview-caption">
          <AnimatePresence initial={false} mode="wait">
            <m.span
              key={shown}
              className="math-graph__preview-label"
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4, transition: exit }}
              transition={quick}
            >
              <code className="math-graph__code">{starter.line}</code>
              <span className="math-graph__preview-note">
                {starter.name} — {starter.note}
              </span>
            </m.span>
          </AnimatePresence>
        </figcaption>
      </m.figure>

      <m.h3 className="math-graph__empty-title" variants={rise}>
        Graph any line that uses <code className="math-graph__code">x</code>
      </m.h3>
      <m.p className="math-graph__empty-text" variants={rise}>
        Its curve draws here and redraws as you type. Give it a name, like{" "}
        <code className="math-graph__code">f(x) = …</code>, and you can call it
        on later lines.
      </m.p>

      {onInsertLine && (
        <m.div className="math-graph__starters" variants={rise}>
          <p className="math-graph__starters-label">
            Start from an example — click to add it as a new line
          </p>
          <div
            className="math-graph__starter-list"
            onMouseLeave={() => setPinned(null)}
          >
            {STARTERS.map((s, i) => (
              <m.button
                key={s.line}
                type="button"
                className={cn(
                  "math-graph__starter",
                  i === shown && "math-graph__starter--active",
                )}
                title={`Add “${s.line}” as a new line`}
                data-testid={`math-graph-starter-${i}-button`}
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                transition={quick}
                onMouseEnter={() => pin(i)}
                onFocus={() => pin(i)}
                onBlur={() => setPinned(null)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => onInsertLine(s.line)}
              >
                {i === shown && (
                  <m.span
                    layoutId={`${uid}-pill`}
                    className="math-graph__starter-pill"
                    transition={glide}
                  />
                )}
                <IconPlus className="math-graph__starter-icon" />
                <span className="math-graph__starter-text">{s.line}</span>
              </m.button>
            ))}
          </div>
        </m.div>
      )}

      <m.ul className="math-graph__tips" variants={rise}>
        <li className="math-graph__tip">
          <IconHandMove className="math-graph__icon" />
          Drag to pan
        </li>
        <li className="math-graph__tip">
          <IconZoomIn className="math-graph__icon" />
          Scroll to zoom
        </li>
        <li className="math-graph__tip">
          <IconCursorText className="math-graph__icon" />
          Caret on a line traces its curve
        </li>
      </m.ul>
    </m.div>
  );
}
