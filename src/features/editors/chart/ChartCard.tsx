import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  IconAdjustmentsHorizontal,
  IconAlertTriangle,
  IconArrowsHorizontal,
  IconGripVertical,
  IconTrash,
} from "@tabler/icons-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  autoTitle,
  CHART_AGGS,
  CHART_TYPES,
  type ChartAgg,
  type ChartSpec,
  type ChartType,
  chartTypeInfo,
} from "@/lib/chart-doc";
import { chartData, isNumericColumn } from "@/lib/chart-render";
import { cn } from "@/lib/cn";
import { ChartTypeIcon } from "@/features/editors/chart/chart-icons";
import { ChartView } from "@/features/editors/chart/ChartView";
import {
  type CsvTable,
  useCsvTable,
} from "@/features/editors/chart/use-csv-table";

/** A workspace CSV a chart can read. */
export type CsvSource = { id: string; path: string; updatedAt: number };

/** Columns to start from once a CSV is picked: a label X and a number Y. */
function defaultColumns(type: ChartType, table: CsvTable) {
  const numeric = table.columns.filter((c) => isNumericColumn(table.rows, c));
  const text = table.columns.filter((c) => !numeric.includes(c));
  if (type === "scatter") {
    return { x: numeric[0] ?? null, y: numeric[1] ?? null };
  }
  if (type === "histogram") return { x: numeric[0] ?? null, y: null };
  const x = text[0] ?? table.columns[0] ?? null;
  return { x, y: numeric.find((c) => c !== x) ?? null };
}

/** One labelled select in the settings row. */
function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="chart-card__field">
      <span className="chart-card__field-label">{label}</span>
      {children}
    </label>
  );
}

/**
 * One chart on the board: drag handle, title, settings (chart type, CSV
 * file, X and Y columns, how rows are folded) and the chart itself. Every
 * type is set up the same way — a CSV and its X and Y columns.
 *
 * @param props.spec - The chart as stored in the `.chart` file.
 * @param props.sources - Every `.csv` in the workspace, by path.
 * @param props.dark - App theme, for the chart palette.
 * @param props.dropBefore - A chart from the palette would land before this one.
 * @param props.onChange - Saves a change to this chart.
 * @param props.onRemove - Takes the chart off the board.
 *
 * Test ids: `chart-card-<chartId>`, `chart-card-<chartId>-drag-button`,
 * `chart-card-<chartId>-title-input`, `chart-card-<chartId>-settings-button`,
 * `chart-card-<chartId>-wide-button`, `chart-card-<chartId>-remove-button`,
 * `chart-card-<chartId>-type-select`, `chart-card-<chartId>-source-select`,
 * `chart-card-<chartId>-x-select`, `chart-card-<chartId>-agg-select`,
 * `chart-card-<chartId>-y-select`, `chart-card-<chartId>-message`,
 * `chart-card-<chartId>-note-message`.
 *
 * CSS: BEM blocks `chart-card` and `chart-pane__slot` (its grid cell),
 * `src/styles/chart-pane.css`.
 */
export function ChartCard({
  spec,
  sources,
  dark,
  dropBefore,
  onChange,
  onRemove,
}: {
  spec: ChartSpec;
  sources: CsvSource[];
  dark: boolean;
  dropBefore: boolean;
  onChange: (patch: Partial<ChartSpec>) => void;
  onRemove: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: spec.id });

  const source = sources.find((s) => s.id === spec.source) ?? null;
  const missing = Boolean(spec.source && !source);
  const table = useCsvTable(source?.id ?? null, source?.updatedAt ?? 0);
  const ready = table.status === "ready" && table.id === spec.source;
  const columns = ready ? table.table.columns : [];
  const info = chartTypeInfo(spec.type);

  const configured = Boolean(source && spec.x);
  const [settingsOpen, setSettingsOpen] = React.useState(!configured);

  // A CSV was just picked (columns cleared): start from sensible columns.
  const onChangeRef = React.useRef(onChange);
  onChangeRef.current = onChange;
  React.useEffect(() => {
    if (!ready || spec.x !== null || spec.y !== null) return;
    const picked = defaultColumns(spec.type, table.table);
    if (!picked.x) return;
    onChangeRef.current({
      ...picked,
      ...(spec.type !== "scatter" && !picked.y ? { agg: "count" } : {}),
    });
    // Only when a table arrives for an unconfigured chart.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, spec.source]);

  const result = React.useMemo(() => {
    if (!ready || !spec.x) return null;
    if (!columns.includes(spec.x)) {
      return {
        ok: false as const,
        message: `“${spec.x}” is no longer a column of ${source?.path}.`,
      };
    }
    if (
      spec.y &&
      !columns.includes(spec.y) &&
      (spec.type === "scatter" || spec.agg !== "count")
    ) {
      return {
        ok: false as const,
        message: `“${spec.y}” is no longer a column of ${source?.path}.`,
      };
    }
    return chartData(spec.type, table.table.rows, spec.x, spec.y, spec.agg);
    // Not `spec`: typing a title or toggling width must not refold the rows.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    ready,
    table,
    columns,
    spec.type,
    spec.x,
    spec.y,
    spec.agg,
    source?.path,
  ]);

  const usesAgg = spec.type !== "scatter";
  const usesY = spec.type === "scatter" || spec.agg !== "count";
  const yLabel = result?.ok ? result.yLabel : "Y";
  // A text Y is counted, not summed — say so in the made-up title too.
  const yIsText = Boolean(
    ready &&
    spec.y &&
    columns.includes(spec.y) &&
    !isNumericColumn(table.table.rows, spec.y),
  );
  const fallbackTitle = autoTitle(spec, yIsText);
  const title = spec.title || fallbackTitle;
  const tid = `chart-card-${spec.id}`;

  let message: string | null = null;
  if (missing)
    message = "The CSV file was deleted or moved out — pick another one.";
  else if (!sources.length)
    message =
      "No .csv files in this workspace yet. Create one, then pick it here.";
  else if (!source) message = "Pick a CSV file to chart.";
  else if (table.status === "error") message = `Could not read ${source.path}.`;
  else if (ready && !columns.length)
    message = `${source.path} has no header row.`;
  else if (ready && !spec.x) message = "Pick the X column.";
  else if (result && !result.ok) message = result.message;

  return (
    <div
      ref={setNodeRef}
      className={cn("chart-pane__slot", spec.wide && "chart-pane__slot--wide")}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      <article
        className={cn(
          "chart-card",
          isDragging && "chart-card--dragging",
          dropBefore && "chart-card--drop-before",
        )}
        data-testid={tid}
      >
        <header className="chart-card__head">
          <button
            type="button"
            ref={setActivatorNodeRef}
            className="chart-card__grip"
            aria-label={`Move ${title}`}
            title="Drag to move"
            data-testid={`${tid}-drag-button`}
            {...attributes}
            {...listeners}
          >
            <IconGripVertical className="chart-card__icon" />
          </button>
          <ChartTypeIcon type={spec.type} className="chart-card__type-icon" />
          <input
            className="chart-card__title"
            value={spec.title}
            placeholder={fallbackTitle}
            aria-label="Chart title"
            data-testid={`${tid}-title-input`}
            onChange={(e) => onChange({ title: e.target.value })}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className={cn(
              "chart-card__tool",
              settingsOpen && "chart-card__tool--on",
            )}
            aria-label="Chart settings"
            aria-pressed={settingsOpen}
            title="Data and columns"
            data-testid={`${tid}-settings-button`}
            onClick={() => setSettingsOpen((o) => !o)}
          >
            <IconAdjustmentsHorizontal className="chart-card__icon" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className={cn(
              "chart-card__tool",
              spec.wide && "chart-card__tool--on",
            )}
            aria-label="Full width"
            aria-pressed={spec.wide}
            title={spec.wide ? "Half width" : "Full width"}
            data-testid={`${tid}-wide-button`}
            onClick={() => onChange({ wide: !spec.wide })}
          >
            <IconArrowsHorizontal className="chart-card__icon" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className="chart-card__tool chart-card__tool--danger"
            aria-label={`Remove ${title}`}
            title="Remove chart"
            data-testid={`${tid}-remove-button`}
            onClick={onRemove}
          >
            <IconTrash className="chart-card__icon" />
          </Button>
        </header>

        {settingsOpen ? (
          <div className="chart-card__settings">
            <Field label="Chart">
              <Select
                value={spec.type}
                onValueChange={(type) => onChange({ type: type as ChartType })}
              >
                <SelectTrigger
                  size="sm"
                  className="chart-card__select"
                  data-testid={`${tid}-type-select`}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent position="popper">
                  {CHART_TYPES.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label="Data">
              <Select
                value={source?.id}
                disabled={!sources.length}
                onValueChange={(id) =>
                  onChange({ source: id, x: null, y: null })
                }
              >
                <SelectTrigger
                  size="sm"
                  className="chart-card__select chart-card__select--wide"
                  data-testid={`${tid}-source-select`}
                >
                  <SelectValue placeholder="Pick a .csv file" />
                </SelectTrigger>
                <SelectContent position="popper">
                  {sources.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.path}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Field label={info.xLabel}>
              <ColumnSelect
                value={spec.x}
                columns={columns}
                table={ready ? table.table : null}
                testId={`${tid}-x-select`}
                onChange={(x) => onChange({ x })}
              />
            </Field>
            {usesAgg ? (
              <Field label="Measure">
                <Select
                  value={spec.agg}
                  onValueChange={(agg) => onChange({ agg: agg as ChartAgg })}
                >
                  <SelectTrigger
                    size="sm"
                    className="chart-card__select"
                    data-testid={`${tid}-agg-select`}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    {CHART_AGGS.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ) : null}
            {usesY ? (
              <Field label={info.yLabel}>
                <ColumnSelect
                  value={spec.y}
                  columns={columns}
                  table={ready ? table.table : null}
                  testId={`${tid}-y-select`}
                  onChange={(y) => onChange({ y })}
                />
              </Field>
            ) : null}
          </div>
        ) : null}

        <div className="chart-card__body">
          {message ? (
            <p className="chart-card__message" data-testid={`${tid}-message`}>
              {missing || (result && !result.ok) ? (
                <IconAlertTriangle aria-hidden className="chart-card__icon" />
              ) : null}
              {message}
            </p>
          ) : result?.ok ? (
            <ChartView
              data={result.data}
              xLabel={spec.x ?? "X"}
              yLabel={yLabel}
              dark={dark}
              label={title}
            />
          ) : (
            <p className="chart-card__message">Reading {source?.path}…</p>
          )}
          {!message && result?.ok && result.note ? (
            <p className="chart-card__note" data-testid={`${tid}-note-message`}>
              {result.note}
            </p>
          ) : null}
        </div>
      </article>
    </div>
  );
}

/** Picks one CSV column; number columns are marked, since Y needs one. */
function ColumnSelect({
  value,
  columns,
  table,
  testId,
  onChange,
}: {
  value: string | null;
  columns: string[];
  table: CsvTable | null;
  testId: string;
  onChange: (column: string) => void;
}) {
  const numeric = React.useMemo(
    () =>
      new Set(
        table ? columns.filter((c) => isNumericColumn(table.rows, c)) : [],
      ),
    [columns, table],
  );
  return (
    <Select
      value={value && columns.includes(value) ? value : undefined}
      disabled={!columns.length}
      onValueChange={onChange}
    >
      <SelectTrigger
        size="sm"
        className="chart-card__select"
        data-testid={testId}
      >
        <SelectValue placeholder="Column">
          {value && columns.includes(value) ? value : undefined}
        </SelectValue>
      </SelectTrigger>
      <SelectContent position="popper">
        {columns.map((c) => (
          <SelectItem key={c} value={c}>
            <span className="chart-card__column">{c}</span>
            <span className="chart-card__column-kind">
              {numeric.has(c) ? "123" : "abc"}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
