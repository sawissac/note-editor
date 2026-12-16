import "@/styles/fake-data-dialog.css";

import { IconPlus, IconSparkles, IconX } from "@tabler/icons-react";
import Papa from "papaparse";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/cn";
import {
  FAKE_KINDS,
  type FakeColumn,
  type FakeFormat,
  type FakeKind,
  fakeKindInfo,
  listValues,
  MAX_FAKE_ROWS,
  nestingClash,
  newFakeColumn,
  recallFakeSetup,
  rememberFakeSetup,
  restoreColumns,
} from "@/lib/fake-data";
import { useFakeWorker } from "@/features/editors/use-fake-worker";

/** Kinds by group, in the order the picker lists them. */
const GROUPS = [...new Set(FAKE_KINDS.map((k) => k.group))].map((group) => ({
  group,
  kinds: FAKE_KINDS.filter((k) => k.group === group),
}));

const ROW_PRESETS = [10, 100, 1000];
/** Rows the preview shows: a table of four, or two JSON items. */
const PREVIEW_ROWS = { csv: 4, json: 2 } as const;

/** The words that differ between a CSV table and a JSON array. */
const WORDS = {
  csv: { column: "column", columns: "Columns", row: "row", rows: "Rows" },
  json: { column: "field", columns: "Fields", row: "item", rows: "Items" },
} as const;

type Preview =
  { format: "csv"; table: string[][] } | { format: "json"; text: string };

/** What stops a generation, or null when the columns are good to go. */
function problemOf(columns: FakeColumn[], rows: number, format: FakeFormat) {
  const { column } = WORDS[format];
  if (!columns.length) return `Add at least one ${column}.`;
  const names = columns.map((c) => c.name.trim());
  if (names.some((n) => !n)) return `Every ${column} needs a name.`;
  const dup = names.find((n, i) => names.indexOf(n) !== i);
  if (dup) return `Two ${column}s are called “${dup}”.`;
  const clash = format === "json" ? nestingClash(names) : null;
  if (clash) {
    return `“${clash}” can't be both a value and a group (“${clash}.…”).`;
  }
  const emptyList = columns.find(
    (c) => c.kind === "list" && !listValues(c.values).length,
  );
  if (emptyList) return `Give “${emptyList.name}” some values to pick from.`;
  if (!Number.isFinite(rows) || rows < 1) return "Pick how many rows to make.";
  return null;
}

/** A small number field for a column setting. */
function NumberField({
  label,
  value,
  testId,
  onChange,
}: {
  label: string;
  value: number;
  testId: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="fake-data-dialog__option">
      <span className="fake-data-dialog__option-label">{label}</span>
      <input
        type="number"
        className="fake-data-dialog__input fake-data-dialog__input--number"
        value={Number.isFinite(value) ? value : ""}
        data-testid={testId}
        onChange={(e) => onChange(e.target.valueAsNumber)}
      />
    </label>
  );
}

/** The settings a column's kind takes: a range, dates, or a list. */
function ColumnOptions({
  column,
  onChange,
}: {
  column: FakeColumn;
  onChange: (patch: Partial<FakeColumn>) => void;
}) {
  const tid = `fake-data-dialog-column-${column.id}`;
  switch (fakeKindInfo(column.kind).options) {
    case "range":
    case "decimal":
      return (
        <div className="fake-data-dialog__options">
          <NumberField
            label="From"
            value={column.min}
            testId={`${tid}-min-input`}
            onChange={(min) => onChange({ min })}
          />
          <NumberField
            label="To"
            value={column.max}
            testId={`${tid}-max-input`}
            onChange={(max) => onChange({ max })}
          />
          {column.kind === "decimal" ? (
            <NumberField
              label="Decimals"
              value={column.decimals}
              testId={`${tid}-decimals-input`}
              onChange={(decimals) => onChange({ decimals })}
            />
          ) : null}
        </div>
      );
    case "dates":
    case "start":
      return (
        <div className="fake-data-dialog__options">
          <label className="fake-data-dialog__option">
            <span className="fake-data-dialog__option-label">
              {column.kind === "dateSequence" ? "Starts" : "From"}
            </span>
            <input
              type="date"
              className="fake-data-dialog__input"
              value={column.from}
              data-testid={`${tid}-from-input`}
              onChange={(e) => onChange({ from: e.target.value })}
            />
          </label>
          {column.kind === "date" ? (
            <label className="fake-data-dialog__option">
              <span className="fake-data-dialog__option-label">To</span>
              <input
                type="date"
                className="fake-data-dialog__input"
                value={column.to}
                data-testid={`${tid}-to-input`}
                onChange={(e) => onChange({ to: e.target.value })}
              />
            </label>
          ) : null}
        </div>
      );
    case "times":
      return (
        <div className="fake-data-dialog__options">
          <label className="fake-data-dialog__option">
            <span className="fake-data-dialog__option-label">From</span>
            <input
              type="time"
              className="fake-data-dialog__input"
              value={column.timeFrom}
              data-testid={`${tid}-time-from-input`}
              onChange={(e) => onChange({ timeFrom: e.target.value })}
            />
          </label>
          <label className="fake-data-dialog__option">
            <span className="fake-data-dialog__option-label">To</span>
            <input
              type="time"
              className="fake-data-dialog__input"
              value={column.timeTo}
              data-testid={`${tid}-time-to-input`}
              onChange={(e) => onChange({ timeTo: e.target.value })}
            />
          </label>
          <label className="fake-data-dialog__check">
            <input
              type="checkbox"
              className="fake-data-dialog__checkbox"
              checked={column.seconds}
              data-testid={`${tid}-seconds-input`}
              onChange={(e) => onChange({ seconds: e.target.checked })}
            />
            Seconds
          </label>
        </div>
      );
    case "list":
      return (
        <div className="fake-data-dialog__options">
          <label className="fake-data-dialog__option fake-data-dialog__option--grow">
            <span className="fake-data-dialog__option-label">
              Values, comma-separated
            </span>
            <input
              className="fake-data-dialog__input"
              value={column.values}
              placeholder="Class A, Class B, Class C"
              data-testid={`${tid}-values-input`}
              onChange={(e) => onChange({ values: e.target.value })}
            />
          </label>
        </div>
      );
    default:
      return null;
  }
}

/**
 * The CSV and JSON editors' "Mock data" dialog ("Generate mock data"): build the table — one row
 * per column (a JSON field), a name and what kind of value it holds (names,
 * emails, numbers in a range, dates, a list to pick from…) — choose how
 * many rows, check the live preview, and generate. The result replaces the
 * file's contents. Faker loads when the dialog first previews.
 *
 * JSON makes an array of objects with typed values; a dotted name
 * (`address.city`) nests.
 *
 * Reopening keeps what was last generated: each column found in the
 * file's header again comes back with the kind and settings it was made
 * with (saved per file, see `rememberFakeSetup`), and the row count too;
 * only columns new to the file are guessed from their names and values.
 *
 * @param props.open - Whether the dialog shows.
 * @param props.onOpenChange - Open / close.
 * @param props.fileId - The file; its last setup is saved under it.
 * @param props.format - `csv` or `json`: what is generated, and the words
 *   the dialog uses (columns / rows, or fields / items).
 * @param props.header - The file's current column names (JSON: the first
 *   item's keys, nested as dotted paths), used to start the column list;
 *   empty → the last setup, or a sample table.
 * @param props.samples - The first row's values by name, to guess a
 *   column's kind when its name doesn't tell.
 * @param props.rowCount - Data rows (JSON: items) the file has now;
 *   non-zero shows the "replaces" warning.
 * @param props.hasContent - The file isn't empty (shows the warning when
 *   there are no rows to count, e.g. a JSON object).
 * @param props.onGenerate - Receives the generated CSV or JSON text.
 *
 * Test ids: `fake-data-dialog`, `fake-data-dialog-column-list`,
 * `fake-data-dialog-column-<id>-row`, `fake-data-dialog-column-<id>-name-input`,
 * `fake-data-dialog-column-<id>-kind-select`,
 * `fake-data-dialog-column-<id>-remove-button`,
 * `fake-data-dialog-column-<id>-{min,max,decimals,from,to,values}-input`,
 * `fake-data-dialog-column-<id>-{time-from,time-to,seconds}-input`,
 * `fake-data-dialog-add-column-button`, `fake-data-dialog-rows-input`,
 * `fake-data-dialog-rows-<n>-button`, `fake-data-dialog-preview-list`,
 * `fake-data-dialog-problem-message`, `fake-data-dialog-replace-message`,
 * `fake-data-dialog-generate-button`.
 *
 * CSS: BEM block `fake-data-dialog` (`src/styles/fake-data-dialog.css`).
 */
export function FakeDataDialog({
  open,
  onOpenChange,
  fileId,
  format,
  header,
  samples,
  rowCount,
  hasContent = rowCount > 0,
  onGenerate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fileId: string;
  format: FakeFormat;
  header: string[];
  samples?: Record<string, unknown>;
  rowCount: number;
  hasContent?: boolean;
  onGenerate: (text: string) => void;
}) {
  const words = WORDS[format];
  const [columns, setColumns] = React.useState<FakeColumn[]>([]);
  const [rows, setRows] = React.useState(100);
  const [preview, setPreview] = React.useState<Preview | null>(null);
  /** Share of rows made (0–1) while generating; null when idle. */
  const [progress, setProgress] = React.useState<number | null>(null);
  const busy = progress !== null;
  const generateText = useFakeWorker(open);
  const [error, setError] = React.useState<string | null>(null);

  // Each opening starts from the file's header as it is now, with the
  // kinds and settings it was last generated with.
  const headerKey = header.join("\u0000");
  React.useEffect(() => {
    if (!open) return;
    const saved = recallFakeSetup(fileId);
    setColumns(restoreColumns(header, saved, samples));
    if (saved) setRows(saved.rows);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, headerKey, fileId]);

  const problem = problemOf(columns, rows, format);

  // Live preview: a few rows, regenerated as the columns change.
  React.useEffect(() => {
    if (!open || problem) {
      setPreview(null);
      return;
    }
    let live = true;
    const timer = setTimeout(() => {
      generateText(columns, PREVIEW_ROWS[format], format)
        .then((text) => {
          if (!live) return;
          setPreview(
            format === "json"
              ? { format, text: text.trim() }
              : { format, table: Papa.parse<string[]>(text.trim()).data },
          );
        })
        .catch(() => live && setPreview(null));
    }, 200);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [open, columns, problem, format, generateText]);

  const patch = (id: string, change: Partial<FakeColumn>) =>
    setColumns((cols) =>
      cols.map((c) => (c.id === id ? { ...c, ...change } : c)),
    );

  const generate = async () => {
    if (problem) return;
    setProgress(0);
    setError(null);
    try {
      const text = await generateText(columns, rows, format, setProgress);
      // Reopening starts from this setup, not from guesses.
      rememberFakeSetup(fileId, { columns, rows });
      onGenerate(text);
      onOpenChange(false);
    } catch (e) {
      // Closing the dialog stops the worker: not an error worth showing.
      if (open) setError(`Could not generate the rows: ${String(e)}`);
    } finally {
      setProgress(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="w-[min(720px,94vw)]"
        data-testid="fake-data-dialog"
      >
        <DialogHeader>
          <DialogTitle>Generate mock data</DialogTitle>
          <DialogDescription>
            {format === "json"
              ? "Build the fields of each item, pick how many, and generate a JSON array."
              : "Build the columns, pick how many rows, and generate."}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="fake-data-dialog__body">
          <section className="fake-data-dialog__section">
            <h3 className="fake-data-dialog__label">{words.columns}</h3>
            <ul
              className="fake-data-dialog__columns"
              data-testid="fake-data-dialog-column-list"
            >
              {columns.map((column) => {
                const tid = `fake-data-dialog-column-${column.id}`;
                return (
                  <li
                    key={column.id}
                    className="fake-data-dialog__column"
                    data-testid={`${tid}-row`}
                  >
                    <div className="fake-data-dialog__column-main">
                      <input
                        className="fake-data-dialog__input fake-data-dialog__input--name"
                        value={column.name}
                        placeholder={
                          format === "json"
                            ? "Field name, e.g. address.city"
                            : "Column name"
                        }
                        aria-label={`${format === "json" ? "Field" : "Column"} name`}
                        data-testid={`${tid}-name-input`}
                        onChange={(e) =>
                          patch(column.id, { name: e.target.value })
                        }
                      />
                      <Select
                        value={column.kind}
                        onValueChange={(kind) =>
                          patch(column.id, { kind: kind as FakeKind })
                        }
                      >
                        <SelectTrigger
                          size="sm"
                          className="fake-data-dialog__kind"
                          aria-label={`Kind of ${column.name || "column"}`}
                          data-testid={`${tid}-kind-select`}
                        >
                          <SelectValue>
                            {fakeKindInfo(column.kind).label}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent
                          position="popper"
                          className="fake-data-dialog__kind-list"
                        >
                          {GROUPS.map(({ group, kinds }) => (
                            <SelectGroup key={group}>
                              <SelectLabel>{group}</SelectLabel>
                              {kinds.map((k) => (
                                <SelectItem key={k.id} value={k.id}>
                                  {k.label}
                                  <span className="fake-data-dialog__example">
                                    {k.example}
                                  </span>
                                </SelectItem>
                              ))}
                            </SelectGroup>
                          ))}
                        </SelectContent>
                      </Select>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        className="fake-data-dialog__remove"
                        aria-label={`Remove ${column.name || "column"}`}
                        title={`Remove ${words.column}`}
                        data-testid={`${tid}-remove-button`}
                        onClick={() =>
                          setColumns((cols) =>
                            cols.filter((c) => c.id !== column.id),
                          )
                        }
                      >
                        <IconX className="fake-data-dialog__icon" />
                      </Button>
                    </div>
                    <ColumnOptions
                      column={column}
                      onChange={(change) => patch(column.id, change)}
                    />
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              className="fake-data-dialog__add"
              data-testid="fake-data-dialog-add-column-button"
              onClick={() =>
                setColumns((cols) => [
                  ...cols,
                  newFakeColumn(`${words.column}${cols.length + 1}`, "word"),
                ])
              }
            >
              <IconPlus className="fake-data-dialog__icon" />
              Add a {words.column}
            </button>
            {format === "json" ? (
              <p className="fake-data-dialog__hint">
                Dots nest: <code>address.city</code> writes{" "}
                <code>{'{ "address": { "city": … } }'}</code>.
              </p>
            ) : null}
          </section>

          <section className="fake-data-dialog__section">
            <h3 className="fake-data-dialog__label">{words.rows}</h3>
            <div className="fake-data-dialog__rows">
              <input
                type="number"
                min={1}
                max={MAX_FAKE_ROWS}
                className="fake-data-dialog__input fake-data-dialog__input--number"
                aria-label={`Number of ${words.row}s`}
                value={Number.isFinite(rows) ? rows : ""}
                data-testid="fake-data-dialog-rows-input"
                onChange={(e) =>
                  setRows(Math.min(MAX_FAKE_ROWS, e.target.valueAsNumber))
                }
              />
              {ROW_PRESETS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={cn(
                    "fake-data-dialog__chip",
                    rows === n && "fake-data-dialog__chip--on",
                  )}
                  aria-pressed={rows === n}
                  data-testid={`fake-data-dialog-rows-${n}-button`}
                  onClick={() => setRows(n)}
                >
                  {n.toLocaleString()}
                </button>
              ))}
              <span className="fake-data-dialog__hint">
                Up to {MAX_FAKE_ROWS.toLocaleString()}
              </span>
            </div>
          </section>

          <section className="fake-data-dialog__section">
            <h3 className="fake-data-dialog__label">Preview</h3>
            {preview?.format === "json" ? (
              <pre
                className="fake-data-dialog__code"
                data-testid="fake-data-dialog-preview-list"
              >
                {preview.text}
              </pre>
            ) : preview && preview.table.length > 1 ? (
              <div className="fake-data-dialog__preview">
                <table
                  className="fake-data-dialog__table"
                  data-testid="fake-data-dialog-preview-list"
                >
                  <thead>
                    <tr>
                      {preview.table[0].map((h, i) => (
                        <th key={i} className="fake-data-dialog__th">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.table.slice(1).map((row, r) => (
                      <tr key={r}>
                        {row.map((cell, c) => (
                          <td key={c} className="fake-data-dialog__td">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="fake-data-dialog__hint">
                {problem ?? "Making a preview…"}
              </p>
            )}
          </section>
        </DialogBody>
        <DialogFooter>
          {problem || error ? (
            <p
              className="fake-data-dialog__problem"
              data-testid="fake-data-dialog-problem-message"
            >
              {error ?? problem}
            </p>
          ) : rowCount > 0 || hasContent ? (
            <p
              className="fake-data-dialog__warn"
              data-testid="fake-data-dialog-replace-message"
            >
              {rowCount > 0
                ? `Replaces the ${rowCount.toLocaleString()} ${words.row}${
                    rowCount === 1 ? "" : "s"
                  } in this file.`
                : "Replaces what is in this file."}
            </p>
          ) : null}
          <DialogClose asChild>
            <Button type="button" variant="outline" size="sm">
              Cancel
            </Button>
          </DialogClose>
          <Button
            type="button"
            size="sm"
            disabled={Boolean(problem) || busy}
            data-testid="fake-data-dialog-generate-button"
            onClick={() => void generate()}
          >
            <IconSparkles />
            {busy
              ? `Generating… ${Math.round((progress ?? 0) * 100)}%`
              : `Generate ${Number.isFinite(rows) ? rows.toLocaleString() : ""} ${words.row}s`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
