/**
 * Draws every `.chart` chart with d3. One entry point for all five types —
 * {@link chartData} folds the CSV rows into what the type plots, from the
 * same X and Y columns, and {@link drawChart} turns that into SVG.
 *
 * Import lazily: it pulls in d3.
 */
import * as d3 from "d3";

import type { ChartAgg, ChartType } from "@/lib/chart-doc";

/** CSV rows keyed by header. */
export type CsvRow = Record<string, string>;

/** One bar / point / slice: a label and its value. */
type Group = { key: string; value: number; n: number };
type Bin = { x0: number; x1: number; value: number; n: number };
type Point = { x: number; y: number };

export type ChartData =
  | { type: "bar" | "line"; groups: Group[]; total: number }
  | { type: "pie"; groups: Group[]; total: number }
  | { type: "histogram"; bins: Bin[] }
  | { type: "scatter"; points: Point[]; skipped: number };

export type ChartResult =
  | {
      ok: true;
      data: ChartData;
      note: string | null;
      /** Y axis title: "Count", "Average score", "Unique class"… */
      yLabel: string;
    }
  | { ok: false; message: string };

/**
 * How a group's Y is folded: a {@link ChartAgg}, or `present` — rows with
 * any Y value, what a sum / average / … falls back to on a text column.
 */
type Fold = ChartAgg | "present";

/** Most bars / line points drawn; past this the rest are left out. */
const MAX_GROUPS = 60;
/** Pie slices before the smallest fold into "Other". */
const MAX_SLICES = 6;

/** "1,234", "$12", "45%" and " 7 " read as numbers; anything else is NaN. */
export function toNumber(raw: string | undefined) {
  if (raw == null) return NaN;
  const t = raw.trim().replace(/[,\s$€£¥%]/g, "");
  return t === "" ? NaN : Number(t);
}

/** Whether most non-empty values of `column` read as numbers. */
export function isNumericColumn(rows: CsvRow[], column: string) {
  let seen = 0;
  let numbers = 0;
  for (const row of rows) {
    const v = row[column];
    if (v == null || v.trim() === "") continue;
    seen += 1;
    if (Number.isFinite(toNumber(v))) numbers += 1;
    if (seen >= 200) break;
  }
  return seen > 0 && numbers / seen >= 0.9;
}

/** One group's value from its rows' Y fields (empty fields left out). */
function fold(ys: string[], agg: Fold, n: number) {
  if (agg === "count") return n;
  if (agg === "present") return ys.length;
  if (agg === "distinct") return new Set(ys).size;
  const values = ys.map(toNumber).filter((v) => Number.isFinite(v));
  if (!values.length) return 0;
  switch (agg) {
    case "sum":
      return d3.sum(values);
    case "avg":
      return d3.mean(values) ?? 0;
    case "min":
      return d3.min(values) ?? 0;
    case "max":
      return d3.max(values) ?? 0;
  }
}

/** Rows grouped by X in first-seen order, each folded with `agg`. */
function groupRows(rows: CsvRow[], x: string, y: string | null, agg: Fold) {
  const order: string[] = [];
  const byKey = new Map<string, { ys: string[]; n: number }>();
  for (const row of rows) {
    const key = (row[x] ?? "").trim();
    if (key === "") continue;
    let g = byKey.get(key);
    if (!g) {
      g = { ys: [], n: 0 };
      byKey.set(key, g);
      order.push(key);
    }
    g.n += 1;
    const v = y && agg !== "count" ? (row[y] ?? "").trim() : "";
    if (v !== "") g.ys.push(v);
  }
  return order.map((key) => {
    const g = byKey.get(key)!;
    return { key, value: fold(g.ys, agg, g.n), n: g.n };
  });
}

const MONTH_NAMES = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];
const monthIndex = (key: string) =>
  MONTH_NAMES.indexOf(key.trim().slice(0, 3).toLowerCase());

/**
 * X order for bars and lines: numbers ascending, month names in calendar
 * order, dates ascending, anything else A→Z (`Item 2` before `Item 10`).
 */
function sortGroups(groups: Group[]) {
  const by = (rank: (g: Group) => number) =>
    groups
      .map((g) => ({ g, r: rank(g) }))
      .sort((a, b) => a.r - b.r)
      .map(({ g }) => g);
  if (groups.every((g) => Number.isFinite(toNumber(g.key)))) {
    return by((g) => toNumber(g.key));
  }
  if (
    groups.every(
      (g) => /^[a-z]{3,9}$/i.test(g.key.trim()) && monthIndex(g.key) >= 0,
    )
  ) {
    return by((g) => monthIndex(g.key));
  }
  if (
    groups.every((g) => /\d/.test(g.key) && Number.isFinite(Date.parse(g.key)))
  ) {
    return by((g) => Date.parse(g.key));
  }
  return [...groups].sort((a, b) =>
    a.key.localeCompare(b.key, undefined, { numeric: true }),
  );
}

/**
 * Folds CSV rows into what a chart of `type` plots, from the X and Y
 * columns. The same call for every type:
 *
 * - bar / line / pie — rows grouped by X; Y folded with `agg` per group.
 * - histogram — X (numbers) cut into bins; Y folded with `agg` per bin.
 * - scatter — one point per row, X against Y (both numbers).
 *
 * `count` needs no Y. A text Y can be counted (`distinct`, or — for a
 * sum / average / … — the rows that have a value, with a note saying so).
 * A message comes back instead of data when the columns cannot make the
 * chart.
 */
export function chartData(
  type: ChartType,
  rows: CsvRow[],
  x: string,
  y: string | null,
  agg: ChartAgg,
): ChartResult {
  const needsY = type === "scatter" || agg !== "count";
  if (needsY && !y) return { ok: false, message: "Pick a Y column." };
  const yIsText = Boolean(y && needsY && !isNumericColumn(rows, y));
  if (type === "scatter" && yIsText) {
    return {
      ok: false,
      message: `A scatter plot needs numbers on Y — “${y}” has none.`,
    };
  }
  const numeric = agg !== "count" && agg !== "distinct";
  const how: Fold = numeric && yIsText ? "present" : agg;
  const yLabel =
    how === "count"
      ? "Count"
      : how === "present"
        ? `Count of ${y}`
        : how === "distinct"
          ? `Unique ${y}`
          : `${{ sum: "Total", avg: "Average", min: "Lowest", max: "Highest" }[how]} ${y}`;
  /** Why the chart counts instead of summing — shown under it. */
  const textNote =
    how === "present"
      ? `“${y}” is text, so rows with a ${y} are counted. Pick a number column to ${{ sum: "sum", avg: "average", min: "take the lowest", max: "take the highest" }[agg as "sum"]}.`
      : null;

  if (type === "scatter") {
    if (!isNumericColumn(rows, x)) {
      return {
        ok: false,
        message: `A scatter plot needs numbers on X — “${x}” has none.`,
      };
    }
    const points: Point[] = [];
    let skipped = 0;
    for (const row of rows) {
      const px = toNumber(row[x]);
      const py = toNumber(row[y!]);
      if (Number.isFinite(px) && Number.isFinite(py))
        points.push({ x: px, y: py });
      else skipped += 1;
    }
    if (!points.length)
      return { ok: false, message: "No row has numbers in both columns." };
    return {
      ok: true,
      data: { type, points, skipped },
      yLabel: y!,
      note: skipped
        ? `${skipped} row${skipped === 1 ? "" : "s"} without two numbers left out`
        : null,
    };
  }

  if (type === "histogram") {
    if (!isNumericColumn(rows, x)) {
      return {
        ok: false,
        message: `A histogram bins numbers — “${x}” has none.`,
      };
    }
    const items = rows
      .map((row) => ({
        v: toNumber(row[x]),
        w: y ? (row[y] ?? "").trim() : "",
      }))
      .filter((d) => Number.isFinite(d.v));
    if (!items.length) return { ok: false, message: "No numbers to bin." };
    const extent = d3.extent(items, (d) => d.v) as [number, number];
    const domain = d3.scaleLinear().domain(extent).nice().domain() as [
      number,
      number,
    ];
    const binner = d3
      .bin<(typeof items)[number], number>()
      .value((d) => d.v)
      .domain(domain)
      .thresholds(d3.thresholdSturges);
    const bins = binner(items).map((b) => ({
      x0: b.x0 ?? 0,
      x1: b.x1 ?? 0,
      n: b.length,
      value: fold(
        b.map((d) => d.w).filter((w) => w !== ""),
        how,
        b.length,
      ),
    }));
    return { ok: true, data: { type, bins }, yLabel, note: textNote };
  }

  let groups = groupRows(rows, x, y, how);
  if (!groups.length)
    return { ok: false, message: `“${x}” is empty in every row.` };

  if (type === "pie") {
    const positive = groups.filter((g) => g.value > 0);
    if (!positive.length) {
      return { ok: false, message: "A pie needs positive values." };
    }
    positive.sort((a, b) => b.value - a.value);
    let slices = positive;
    if (positive.length > MAX_SLICES + 1) {
      const rest = positive.slice(MAX_SLICES);
      slices = [
        ...positive.slice(0, MAX_SLICES),
        {
          key: "Other",
          value: d3.sum(rest, (g) => g.value),
          n: d3.sum(rest, (g) => g.n),
        },
      ];
    }
    const dropped = groups.length - positive.length;
    return {
      ok: true,
      data: { type, groups: slices, total: d3.sum(slices, (g) => g.value) },
      yLabel,
      note:
        textNote ??
        (dropped
          ? `${dropped} categor${dropped === 1 ? "y" : "ies"} at zero or below left out`
          : positive.length > MAX_SLICES + 1
            ? `Smallest ${positive.length - MAX_SLICES} folded into Other`
            : null),
    };
  }

  groups = sortGroups(groups);
  const total = groups.length;
  return {
    ok: true,
    data: { type, groups: groups.slice(0, MAX_GROUPS), total },
    yLabel,
    note:
      textNote ??
      (total > MAX_GROUPS
        ? `Showing the first ${MAX_GROUPS} of ${total} ${x} values`
        : null),
  };
}

/* ── drawing ─────────────────────────────────────────────────────────── */

/**
 * Categorical slots, light / dark — the validated default data-viz palette.
 * Slot 1 is the single-series colour; pies take slots in order.
 */
const SERIES = {
  light: ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17"],
  dark: ["#338ced", "#e76624", "#00a888", "#d28e05", "#e24d8b", "#0aac23"],
};
const OTHER = { light: "#a3a3a3", dark: "#6b6b6b" };

/** Scatter plots past this many points draw on a canvas instead of SVG. */
const SVG_DOT_LIMIT = 1_500;

const MARGIN = { top: 12, right: 16, bottom: 44, left: 48 };

export type DrawOptions = {
  width: number;
  height: number;
  dark: boolean;
  xLabel: string;
  yLabel: string;
};

const fmt = d3.format(",.4~r");
const fmtShort = d3.format("~s");

/**
 * d3 axes write their own font attributes; drop them and class the parts so
 * the stylesheet sets type and colour (BEM — no descendant selectors).
 */
function styleAxis(axis: d3.Selection<SVGGElement, unknown, null, undefined>) {
  axis.attr("font-family", null).attr("font-size", null);
  axis.selectAll(".tick text").attr("class", "chart-view__tick");
}

/** A bar with its data end rounded, square on the baseline. */
function barPath(x: number, y: number, w: number, h: number, up: boolean) {
  const r = Math.max(0, Math.min(4, w / 2, Math.abs(h)));
  if (h <= 0) return "";
  if (up) {
    return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
  }
  return `M${x},${y}V${y + h - r}Q${x},${y + h} ${x + r},${y + h}H${x + w - r}Q${x + w},${y + h} ${x + w},${y + h - r}V${y}Z`;
}

/**
 * Draws `data` into `root` (cleared first): an SVG plus one tooltip div.
 * Text and grid use the app's tokens; marks use the categorical palette for
 * the current theme.
 */
export function drawChart(
  root: HTMLElement,
  data: ChartData,
  opts: DrawOptions,
) {
  const { width, height, dark } = opts;
  const palette = dark ? SERIES.dark : SERIES.light;
  const ink = palette[0];
  root.replaceChildren();

  const tip = d3
    .select(root)
    .append("div")
    .attr("class", "chart-view__tooltip")
    .attr("role", "status");
  const showTip = (event: MouseEvent, label: string, value: string) => {
    const [mx, my] = d3.pointer(event, root);
    tip
      .html("")
      .call((t) =>
        t.append("span").attr("class", "chart-view__tooltip-label").text(label),
      )
      .call((t) =>
        t.append("span").attr("class", "chart-view__tooltip-value").text(value),
      )
      .classed("chart-view__tooltip--shown", true)
      .style("left", `${Math.min(mx + 12, width - 140)}px`)
      .style("top", `${Math.max(my - 40, 0)}px`);
  };
  const hideTip = () => tip.classed("chart-view__tooltip--shown", false);

  const svg = d3
    .select(root)
    .append("svg")
    .attr("class", "chart-view__svg")
    .attr("width", width)
    .attr("height", height)
    .attr("viewBox", `0 0 ${width} ${height}`)
    .attr("role", "img");

  if (data.type === "pie") {
    drawPie(svg, data, opts, palette, dark, showTip, hideTip);
    return;
  }

  const innerW = Math.max(10, width - MARGIN.left - MARGIN.right);
  const innerH = Math.max(10, height - MARGIN.top - MARGIN.bottom);
  const g = svg
    .append("g")
    .attr("transform", `translate(${MARGIN.left},${MARGIN.top})`);

  // Y: every type plots numbers upward.
  const yValues =
    data.type === "scatter"
      ? data.points.map((p) => p.y)
      : data.type === "histogram"
        ? data.bins.map((b) => b.value)
        : data.groups.map((d) => d.value);
  const [yMin = 0, yMax = 0] = d3.extent(yValues);
  const yDomain: [number, number] =
    data.type === "scatter"
      ? [yMin, yMax === yMin ? yMin + 1 : yMax]
      : [Math.min(0, yMin), Math.max(0, yMax) || 1];
  const y = d3.scaleLinear().domain(yDomain).nice().range([innerH, 0]);

  const yAxis = g
    .append("g")
    .attr("class", "chart-view__axis")
    .call(
      d3
        .axisLeft(y)
        .ticks(5)
        .tickSize(-innerW)
        .tickFormat((v) => fmtShort(v as number)),
    );
  yAxis.select(".domain").remove();
  styleAxis(yAxis);
  yAxis.selectAll(".tick line").attr("class", "chart-view__grid");

  const axisTitle = (text: string, x: number, yPos: number, rotate = false) =>
    svg
      .append("text")
      .attr("class", "chart-view__axis-title")
      .attr("text-anchor", "middle")
      .attr(
        "transform",
        `translate(${x},${yPos})${rotate ? " rotate(-90)" : ""}`,
      )
      .text(text);
  axisTitle(opts.xLabel, MARGIN.left + innerW / 2, height - 6);
  axisTitle(opts.yLabel, 12, MARGIN.top + innerH / 2, true);

  const baseline = g
    .append("line")
    .attr("class", "chart-view__baseline")
    .attr("x1", 0)
    .attr("x2", innerW)
    .attr("y1", y(Math.max(yDomain[0], Math.min(0, yDomain[1]))))
    .attr("y2", y(Math.max(yDomain[0], Math.min(0, yDomain[1]))));

  const xAxisG = g
    .append("g")
    .attr("class", "chart-view__axis")
    .attr("transform", `translate(0,${innerH})`);

  /** Hides every n-th label so category names never collide. */
  const thinLabels = (count: number) => {
    const every = Math.max(1, Math.ceil((count * 56) / innerW));
    xAxisG
      .selectAll<SVGGElement, unknown>(".tick")
      .attr("opacity", (_d, i) => (i % every === 0 ? 1 : 0));
  };

  if (data.type === "bar") {
    const x = d3
      .scaleBand()
      .domain(data.groups.map((d) => d.key))
      .range([0, innerW])
      .paddingInner(0.35)
      .paddingOuter(0.2);
    xAxisG.call(d3.axisBottom(x).tickSizeOuter(0).tickSize(0).tickPadding(8));
    xAxisG.select(".domain").remove();
    styleAxis(xAxisG);
    thinLabels(data.groups.length);
    const zero = y(0);
    const w = Math.min(x.bandwidth(), 56);
    g.append("g")
      .selectAll("path")
      .data(data.groups)
      .join("path")
      .attr("class", "chart-view__mark")
      .attr("fill", ink)
      .attr("d", (d) => {
        const top = y(Math.max(0, d.value));
        const h = Math.abs(y(d.value) - zero);
        const bx = (x(d.key) ?? 0) + (x.bandwidth() - w) / 2;
        return barPath(bx, d.value >= 0 ? top : zero, w, h, d.value >= 0);
      })
      .on("mousemove", (event: MouseEvent, d) =>
        showTip(event, d.key, fmt(d.value)),
      )
      .on("mouseleave", hideTip);
    baseline.raise();
    return;
  }

  if (data.type === "histogram") {
    const first = data.bins[0];
    const last = data.bins[data.bins.length - 1];
    const x = d3
      .scaleLinear()
      .domain([first?.x0 ?? 0, last?.x1 ?? 1])
      .range([0, innerW]);
    xAxisG.call(
      d3
        .axisBottom(x)
        .ticks(Math.min(10, data.bins.length))
        .tickSizeOuter(0)
        .tickFormat((v) => fmtShort(v as number)),
    );
    xAxisG.select(".domain").remove();
    styleAxis(xAxisG);
    const zero = y(0);
    g.append("g")
      .selectAll("path")
      .data(data.bins)
      .join("path")
      .attr("class", "chart-view__mark")
      .attr("fill", ink)
      // 2px surface gap between neighbouring bins.
      .attr("d", (d) => {
        const bx = x(d.x0) + 1;
        const w = Math.max(1, x(d.x1) - x(d.x0) - 2);
        return barPath(
          bx,
          y(Math.max(0, d.value)),
          w,
          Math.abs(y(d.value) - zero),
          true,
        );
      })
      .on("mousemove", (event: MouseEvent, d) =>
        showTip(
          event,
          `${fmt(d.x0)} – ${fmt(d.x1)}`,
          `${fmt(d.value)}${d.n !== d.value ? ` · ${d.n} rows` : ""}`,
        ),
      )
      .on("mouseleave", hideTip);
    baseline.raise();
    return;
  }

  if (data.type === "scatter") {
    const [xMin = 0, xMax = 1] = d3.extent(data.points, (p) => p.x);
    const x = d3
      .scaleLinear()
      .domain([xMin, xMax === xMin ? xMin + 1 : xMax])
      .nice()
      .range([0, innerW]);
    xAxisG.call(
      d3
        .axisBottom(x)
        .ticks(6)
        .tickSize(-innerH)
        .tickFormat((v) => fmtShort(v as number)),
    );
    xAxisG.select(".domain").remove();
    styleAxis(xAxisG);
    xAxisG.selectAll(".tick line").attr("class", "chart-view__grid");
    if (data.points.length <= SVG_DOT_LIMIT) {
      g.append("g")
        .selectAll("circle")
        .data(data.points)
        .join("circle")
        .attr("class", "chart-view__dot")
        .attr("cx", (p) => x(p.x))
        .attr("cy", (p) => y(p.y))
        .attr("r", 4)
        .attr("fill", ink)
        .on("mousemove", (event: MouseEvent, p) =>
          showTip(
            event,
            `${opts.xLabel} ${fmt(p.x)}`,
            `${opts.yLabel} ${fmt(p.y)}`,
          ),
        )
        .on("mouseleave", hideTip);
      return;
    }

    // Many points: one canvas under the axes instead of an SVG node per
    // dot, and hover finds the nearest dot through a Delaunay index.
    const ratio = window.devicePixelRatio || 1;
    const canvas = document.createElement("canvas");
    canvas.className = "chart-view__canvas";
    canvas.width = Math.round(innerW * ratio);
    canvas.height = Math.round(innerH * ratio);
    canvas.style.width = `${innerW}px`;
    canvas.style.height = `${innerH}px`;
    canvas.style.left = `${MARGIN.left}px`;
    canvas.style.top = `${MARGIN.top}px`;
    root.insertBefore(canvas, root.firstChild);
    const px = new Float64Array(data.points.length);
    const py = new Float64Array(data.points.length);
    data.points.forEach((p, i) => {
      px[i] = x(p.x);
      py[i] = y(p.y);
    });
    const ctx = canvas.getContext("2d");
    if (ctx) {
      const r = data.points.length > 10_000 ? 1.75 : 2.5;
      ctx.scale(ratio, ratio);
      ctx.fillStyle = ink;
      ctx.globalAlpha = data.points.length > 10_000 ? 0.4 : 0.6;
      ctx.beginPath();
      for (let i = 0; i < px.length; i += 1) {
        ctx.moveTo(px[i] + r, py[i]);
        ctx.arc(px[i], py[i], r, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    const focus = g
      .append("circle")
      .attr("class", "chart-view__dot")
      .attr("r", 5)
      .attr("fill", ink)
      .attr("opacity", 0);
    let delaunay: d3.Delaunay<number> | null = null;
    g.append("rect")
      .attr("width", innerW)
      .attr("height", innerH)
      .attr("fill", "transparent")
      .on("mousemove", (event: MouseEvent) => {
        // Built on first hover: tens of ms for 50,000 points.
        delaunay ??= new d3.Delaunay(
          Float64Array.from({ length: px.length * 2 }, (_, i) =>
            i % 2 ? py[(i - 1) / 2] : px[i / 2],
          ),
        );
        const [mx, my] = d3.pointer(event);
        const i = delaunay.find(mx, my);
        if (Math.hypot(px[i] - mx, py[i] - my) > 16) {
          focus.attr("opacity", 0);
          hideTip();
          return;
        }
        const p = data.points[i];
        focus.attr("cx", px[i]).attr("cy", py[i]).attr("opacity", 1);
        showTip(
          event,
          `${opts.xLabel} ${fmt(p.x)}`,
          `${opts.yLabel} ${fmt(p.y)}`,
        );
      })
      .on("mouseleave", () => {
        focus.attr("opacity", 0);
        hideTip();
      });
    return;
  }

  // Line: points spaced evenly in X order, a crosshair follows the pointer.
  const x = d3
    .scalePoint()
    .domain(data.groups.map((d) => d.key))
    .range([0, innerW])
    .padding(0.3);
  xAxisG.call(d3.axisBottom(x).tickSize(0).tickPadding(8));
  xAxisG.select(".domain").remove();
  styleAxis(xAxisG);
  thinLabels(data.groups.length);
  const line = d3
    .line<Group>()
    .x((d) => x(d.key) ?? 0)
    .y((d) => y(d.value));
  g.append("path")
    .datum(data.groups)
    .attr("class", "chart-view__line")
    .attr("stroke", ink)
    .attr("d", line);
  const dots = g
    .append("g")
    .selectAll("circle")
    .data(data.groups)
    .join("circle")
    .attr("class", "chart-view__dot")
    .attr("cx", (d) => x(d.key) ?? 0)
    .attr("cy", (d) => y(d.value))
    .attr("r", data.groups.length > 30 ? 0 : 4)
    .attr("fill", ink);
  const cross = g
    .append("line")
    .attr("class", "chart-view__crosshair")
    .attr("y1", 0)
    .attr("y2", innerH)
    .attr("opacity", 0);
  g.append("rect")
    .attr("width", innerW)
    .attr("height", innerH)
    .attr("fill", "transparent")
    .on("mousemove", (event: MouseEvent) => {
      const [px] = d3.pointer(event);
      const nearest = d3.least(data.groups, (d) =>
        Math.abs((x(d.key) ?? 0) - px),
      );
      if (!nearest) return;
      const cx = x(nearest.key) ?? 0;
      cross.attr("x1", cx).attr("x2", cx).attr("opacity", 1);
      dots.attr("r", (d) =>
        d === nearest ? 6 : data.groups.length > 30 ? 0 : 4,
      );
      showTip(event, nearest.key, fmt(nearest.value));
    })
    .on("mouseleave", () => {
      cross.attr("opacity", 0);
      dots.attr("r", data.groups.length > 30 ? 0 : 4);
      hideTip();
    });
}

function drawPie(
  svg: d3.Selection<SVGSVGElement, unknown, null, undefined>,
  data: Extract<ChartData, { type: "pie" }>,
  opts: DrawOptions,
  palette: string[],
  dark: boolean,
  showTip: (event: MouseEvent, label: string, value: string) => void,
  hideTip: () => void,
) {
  const { width, height } = opts;
  const colorOf = (d: Group, i: number) =>
    d.key === "Other" && i >= MAX_SLICES
      ? dark
        ? OTHER.dark
        : OTHER.light
      : palette[i % palette.length];
  const pct = (v: number) => `${Math.round((v / data.total) * 100)}%`;

  // Legend across the top: swatch + name + share — identity never by colour alone.
  const legend = svg.append("g").attr("class", "chart-view__legend");
  let lx = 8;
  let ly = 14;
  data.groups.forEach((d, i) => {
    const item = legend.append("g").attr("transform", `translate(${lx},${ly})`);
    item
      .append("rect")
      .attr("x", 0)
      .attr("y", -9)
      .attr("width", 10)
      .attr("height", 10)
      .attr("rx", 2)
      .attr("fill", colorOf(d, i));
    const text = item
      .append("text")
      .attr("class", "chart-view__legend-text")
      .attr("x", 15)
      .attr("y", 0)
      .text(`${d.key} ${pct(d.value)}`);
    const w = (text.node()?.getComputedTextLength() ?? 60) + 30;
    lx += w;
    if (lx > width - 60 && i < data.groups.length - 1) {
      lx = 8;
      ly += 18;
    }
  });

  const top = ly + 14;
  const radius = Math.max(20, Math.min(width, height - top) / 2 - 8);
  const g = svg
    .append("g")
    .attr("transform", `translate(${width / 2},${top + (height - top) / 2})`);
  const arcs = d3
    .pie<Group>()
    .sort(null)
    .value((d) => d.value)(data.groups);
  const arc = d3
    .arc<d3.PieArcDatum<Group>>()
    .innerRadius(0)
    .outerRadius(radius);
  g.selectAll("path")
    .data(arcs)
    .join("path")
    .attr("class", "chart-view__slice")
    .attr("fill", (d, i) => colorOf(d.data, i))
    .attr("d", arc)
    .on("mousemove", (event: MouseEvent, d) =>
      showTip(event, d.data.key, `${fmt(d.data.value)} · ${pct(d.data.value)}`),
    )
    .on("mouseleave", hideTip);
}
