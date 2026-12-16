/**
 * A `.chart` file is a board of charts. Each chart reads one workspace
 * `.csv` (by file id) and plots two of its columns — X and Y — so every
 * chart type is configured the same way; only how X and Y are drawn differs.
 */

export type ChartType = "bar" | "line" | "histogram" | "scatter" | "pie";

/**
 * How rows that share an X are folded into one Y. `count` ignores Y (it
 * counts rows), so a chart with `count` needs only an X column. `distinct`
 * works on any Y; sum / avg / min / max need numbers — on a text Y they
 * count the rows that have a value instead.
 */
export type ChartAgg = "sum" | "avg" | "count" | "distinct" | "min" | "max";

export type ChartSpec = {
  id: string;
  type: ChartType;
  /** Shown above the chart; empty = a title made from the columns. */
  title: string;
  /** File id of the `.csv` the chart reads. */
  source: string | null;
  /** Column (header) names. */
  x: string | null;
  y: string | null;
  agg: ChartAgg;
  /** Board width: half (two to a row) or the full row. */
  wide: boolean;
};

export type ChartDoc = { charts: ChartSpec[] };

export const CHART_TYPES: ReadonlyArray<{
  id: ChartType;
  label: string;
  /** What the chart is for — the palette's hint. */
  hint: string;
  /** What X and Y mean for this type. */
  xLabel: string;
  yLabel: string;
  /** Whether rows are grouped by X (and folded with `agg`). */
  grouped: boolean;
}> = [
  {
    id: "bar",
    label: "Bar chart",
    hint: "Compare categories",
    xLabel: "Category (X)",
    yLabel: "Value (Y)",
    grouped: true,
  },
  {
    id: "line",
    label: "Line chart",
    hint: "Show trends over time",
    xLabel: "Time or order (X)",
    yLabel: "Value (Y)",
    grouped: true,
  },
  {
    id: "histogram",
    label: "Histogram",
    hint: "Show how values are distributed",
    xLabel: "Values to bin (X)",
    yLabel: "Value per bin (Y)",
    grouped: true,
  },
  {
    id: "scatter",
    label: "Scatter plot",
    hint: "Show the relationship between two variables",
    xLabel: "Number (X)",
    yLabel: "Number (Y)",
    grouped: false,
  },
  {
    id: "pie",
    label: "Pie chart",
    hint: "Show parts of a whole, with only a few categories",
    xLabel: "Slice (X)",
    yLabel: "Size (Y)",
    grouped: true,
  },
];

export const CHART_AGGS: ReadonlyArray<{ id: ChartAgg; label: string }> = [
  { id: "count", label: "Count rows" },
  { id: "distinct", label: "Count unique Y" },
  { id: "sum", label: "Sum of Y" },
  { id: "avg", label: "Average of Y" },
  { id: "min", label: "Smallest Y" },
  { id: "max", label: "Largest Y" },
];

export function chartTypeInfo(type: ChartType) {
  return CHART_TYPES.find((t) => t.id === type) ?? CHART_TYPES[0];
}

const TYPE_IDS = new Set<string>(CHART_TYPES.map((t) => t.id));
const AGG_IDS = new Set<string>(CHART_AGGS.map((a) => a.id));

export function newChartId() {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

/** A fresh, unconfigured chart of `type`. */
export function newChart(type: ChartType): ChartSpec {
  return {
    id: newChartId(),
    type,
    title: "",
    source: null,
    x: null,
    y: null,
    // A histogram counts how many values land in each bin; a pie counts
    // rows per slice until a Y is picked.
    agg: type === "histogram" || type === "pie" ? "count" : "sum",
    wide: false,
  };
}

export const EMPTY_CHART_DOC: ChartDoc = { charts: [] };

export function serializeChartDoc(doc: ChartDoc) {
  return `${JSON.stringify(doc, null, 2)}\n`;
}

/** Starter content for a new `.chart` file: an empty board. */
export const BLANK_CHART = serializeChartDoc(EMPTY_CHART_DOC);

const str = (v: unknown) => (typeof v === "string" && v ? v : null);

/** Reads a stored `.chart`; unreadable charts are dropped, never guessed. */
export function parseChartDoc(text: string): ChartDoc {
  try {
    const raw = JSON.parse(text) as { charts?: unknown } | null;
    if (!raw || !Array.isArray(raw.charts)) return { charts: [] };
    const seen = new Set<string>();
    const charts: ChartSpec[] = [];
    for (const item of raw.charts as Record<string, unknown>[]) {
      if (!item || typeof item !== "object") continue;
      if (typeof item.type !== "string" || !TYPE_IDS.has(item.type)) continue;
      let id = str(item.id) ?? newChartId();
      if (seen.has(id)) id = newChartId();
      seen.add(id);
      charts.push({
        id,
        type: item.type as ChartType,
        title: typeof item.title === "string" ? item.title : "",
        source: str(item.source),
        x: str(item.x),
        y: str(item.y),
        agg:
          typeof item.agg === "string" && AGG_IDS.has(item.agg)
            ? (item.agg as ChartAgg)
            : "sum",
        wide: item.wide === true,
      });
    }
    return { charts };
  } catch {
    return { charts: [] };
  }
}

/**
 * The title shown when the user wrote none: "Average score by class".
 * `yIsText`: Y holds text, so a sum / average / … counts its rows instead.
 */
export function autoTitle(spec: ChartSpec, yIsText = false) {
  if (!spec.x) return chartTypeInfo(spec.type).label;
  if (spec.type === "scatter")
    return spec.y ? `${spec.y} vs ${spec.x}` : spec.x;
  if (spec.agg === "count" || !spec.y) {
    return spec.type === "histogram"
      ? `How ${spec.x} is distributed`
      : `Rows by ${spec.x}`;
  }
  const word =
    spec.agg === "distinct"
      ? "Unique"
      : yIsText
        ? "Count of"
        : { sum: "Total", avg: "Average", min: "Lowest", max: "Highest" }[
            spec.agg
          ];
  return spec.type === "histogram"
    ? `${word} ${spec.y} per ${spec.x} range`
    : `${word} ${spec.y} by ${spec.x}`;
}
