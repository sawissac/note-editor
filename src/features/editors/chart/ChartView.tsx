import * as React from "react";

import { type ChartData, drawChart } from "@/lib/chart-render";

/** Plot height — keep in step with `.chart-view` (h-65); the width follows the card. */
const HEIGHT = 260;

/**
 * One chart drawn by d3 ({@link drawChart}) into a box that tracks its own
 * width, so the chart redraws when the card is resized or made wide.
 *
 * @param props.data - What to plot, from `chartData`.
 * @param props.xLabel - X axis title (the X column).
 * @param props.yLabel - Y axis title ("Count" or the Y column).
 * @param props.dark - App theme; picks the dark-mode palette steps.
 * @param props.label - Accessible name of the chart image.
 *
 * Test ids: `chart-view` (the drawing box).
 *
 * CSS: BEM block `chart-view` (`src/styles/chart-pane.css`); the SVG and
 * tooltip nodes d3 makes carry `chart-view__*` classes.
 */
export function ChartView({
  data,
  xLabel,
  yLabel,
  dark,
  label,
}: {
  data: ChartData;
  xLabel: string;
  yLabel: string;
  dark: boolean;
  label: string;
}) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(0);
  const labelRef = React.useRef(label);
  labelRef.current = label;

  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.round(entry.contentRect.width));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  React.useEffect(() => {
    const el = ref.current;
    if (!el || width < 40) return;
    drawChart(el, data, { width, height: HEIGHT, dark, xLabel, yLabel });
    el.querySelector("svg")?.setAttribute("aria-label", labelRef.current);
  }, [data, width, dark, xLabel, yLabel]);

  // The title changes as the user types it: relabel, never redraw.
  React.useEffect(() => {
    ref.current?.querySelector("svg")?.setAttribute("aria-label", label);
  }, [label]);

  return <div ref={ref} className="chart-view" data-testid="chart-view" />;
}
