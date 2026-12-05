import "@/styles/sql-pane.css";
import {
  IconAlertTriangle,
  IconLoader2,
  IconPlayerPlay,
  IconTable,
  IconTableOff,
} from "@tabler/icons-react";
import * as React from "react";
import type { QueryExecResult, SqlJsStatic } from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";

import { Button } from "@/components/ui/button";
import {
  ResizableGroup,
  ResizableHandle,
  ResizablePanel,
} from "@/components/ui/resizable";
import { cn } from "@/lib/cn";
import { kindOf } from "@/lib/file-types";
import {
  type CsvShape,
  createdTable,
  createTableSql,
  findCsvBindings,
  importCsv,
  inferCsvShape,
  quoteIdent,
  tableNameFor,
} from "@/lib/sql-csv";
import { storage } from "@/lib/storage";
import * as ui from "@/lib/ui-styles";
import { saveContent } from "@/store/actions";
import type { FsNode } from "@/store/fs-slice";
import { getPath } from "@/store/selectors";
import { useAppDispatch, useAppStore } from "@/store";
import type {
  CodeEditorApi,
  CompletionSource,
} from "@/features/editors/CodeEditor";
import { FileBarSlot } from "@/features/editors/file-bar-slot";
import { LazyCodeEditor } from "@/features/editors/LazyCodeEditor";
import {
  type PaneProps,
  useSaveHandler,
} from "@/features/editors/pane-context";
import { useDebouncedSave } from "@/features/editors/use-file-content";

/** Rows drawn per result set; the rest are counted, not rendered. */
const MAX_ROWS = 1000;

let sqlite: Promise<SqlJsStatic> | null = null;
/** SQLite (sql.js, WebAssembly) — fetched on the first Run only. */
function loadSqlite() {
  sqlite ??= import("sql.js").then((m) =>
    m.default({ locateFile: () => wasmUrl }),
  );
  return sqlite;
}

type CsvFile = { id: string; name: string; path: string; updatedAt: number };

/** Every `.csv` in the workspace, by path (`folder/sales.csv`). */
function csvFiles(nodes: Record<string, FsNode>): CsvFile[] {
  return Object.values(nodes)
    .filter((n) => n.type === "file" && kindOf(n.name) === "csv")
    .map((n) => ({
      id: n.id,
      name: n.name,
      path: getPath(nodes, n.id).join("/"),
      updatedAt: n.updatedAt,
    }))
    .sort((a, b) => a.path.localeCompare(b.path));
}

/** A `-- @csv` path → its file: exact path first, then a unique file name. */
function resolveCsv(files: CsvFile[], path: string) {
  const want = path.trim().replace(/^\/+/, "").toLowerCase();
  const byPath = files.find((f) => f.path.toLowerCase() === want);
  if (byPath) return byPath;
  const byName = files.filter((f) => f.name.toLowerCase() === want);
  return byName.length === 1 ? byName[0] : undefined;
}

async function readCsv(file: CsvFile) {
  const text = await storage.getContent(file.id);
  if (typeof text !== "string")
    throw new Error(`@csv: "${file.path}" is empty`);
  return text;
}

/** Inferred shapes, keyed by file id + last save, so edits re-infer. */
const shapes = new Map<string, Promise<CsvShape>>();
function shapeOf(file: CsvFile) {
  const key = `${file.id}:${file.updatedAt}`;
  let shape = shapes.get(key);
  if (!shape) {
    shape = readCsv(file).then(inferCsvShape);
    shape.catch(() => shapes.delete(key));
    shapes.set(key, shape);
  }
  return shape;
}

/** Escapes text for Monaco snippet syntax. */
function snippetText(text: string) {
  return text.replace(/[\\$}]/g, "\\$&");
}

/** `CREATE TABLE` (and `IF NOT EXISTS`, `TEMP`) up to a half-typed name. */
const CREATE_TABLE_RE =
  /\bCREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[\w"]*$/i;

type CsvImport = { table: string; path: string; rows: number };

type RunState =
  | { status: "idle" }
  | { status: "running" }
  | {
      status: "done";
      results: QueryExecResult[];
      changes: number;
      imported: CsvImport[];
      ms: number;
      scope: "selection" | "file";
    }
  | { status: "error"; message: string; scope: "selection" | "file" };

/**
 * SQL scratchpad: Monaco SQL editor above, results below. Run (⌘/Ctrl+Enter)
 * executes the selection — or the whole file — in a fresh in-memory SQLite
 * database, so each run is reproducible: create, fill and query in one go.
 */
export default function SqlPane({
  id,
  content,
  autoFocus,
  registerSave,
}: PaneProps) {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const [text, setText] = React.useState(
    typeof content === "string" ? content : "",
  );
  const textRef = React.useRef(text);
  const [focusOnMount] = React.useState(autoFocus);
  const [run, setRun] = React.useState<RunState>({ status: "idle" });
  // Results panel starts hidden; Run reveals it, the toggle hides it again.
  const [showResults, setShowResults] = React.useState(false);
  const apiRef = React.useRef<CodeEditorApi | null>(null);
  const save = useDebouncedSave(
    (value) => void dispatch(saveContent(id, value)),
  );
  useSaveHandler(registerSave, () => dispatch(saveContent(id, text)));

  // After `CREATE TABLE `: every workspace CSV, with its columns typed.
  const completions = React.useCallback<CompletionSource>(
    async (line) => {
      const match = CREATE_TABLE_RE.exec(line);
      if (!match) return null;
      const files = csvFiles(store.getState().fs.nodes);
      const items = await Promise.all(
        files.map(async (file) => {
          const shape = await shapeOf(file).catch(() => null);
          if (!shape || shape.columns.length === 0) return null;
          const table = tableNameFor(file.name);
          const quoted = snippetText(quoteIdent(table));
          const insertText = snippetText(
            createTableSql(file.path, table, shape.columns),
          ).replace(
            `CREATE TABLE ${quoted} (`,
            `CREATE TABLE \${1:${quoted}} (`,
          );
          return {
            label: file.path,
            detail: `${table} · ${shape.columns.length} columns`,
            documentation: [
              `**${file.path}** → table \`${table}\``,
              "",
              "| column | type |",
              "| --- | --- |",
              ...shape.columns.map((c) => `| ${c.name} | ${c.type} |`),
              ...(shape.hasHeader
                ? []
                : ["", "_No header row: columns are numbered._"]),
            ].join("\n"),
            insertText,
          };
        }),
      );
      return {
        replace: line.length - match.index,
        items: items.filter((item) => item !== null),
      };
    },
    [store],
  );

  const execute = React.useCallback(async () => {
    const selected = apiRef.current?.selectedText().trim() ?? "";
    const scope = selected ? "selection" : "file";
    const sql = selected || textRef.current;
    if (!sql.trim()) return;
    setShowResults(true);
    setRun({ status: "running" });
    try {
      // `-- @csv <path>` above a CREATE TABLE: read those files up front.
      const files = csvFiles(store.getState().fs.nodes);
      const csvByTable = new Map<string, { path: string; text: string }>();
      for (const { table, path } of findCsvBindings(sql)) {
        const file = resolveCsv(files, path);
        if (!file)
          throw new Error(`@csv: no CSV file "${path}" in the workspace`);
        csvByTable.set(table.toLowerCase(), {
          path: file.path,
          text: await readCsv(file),
        });
      }
      const SQL = await loadSqlite();
      const db = new SQL.Database();
      try {
        const started = performance.now();
        const results: QueryExecResult[] = [];
        const imported: CsvImport[] = [];
        for (const stmt of db.iterateStatements(sql)) {
          const columns = stmt.getColumnNames();
          const values: QueryExecResult["values"] = [];
          while (stmt.step()) values.push(stmt.get());
          if (columns.length > 0) results.push({ columns, values });
          const table = createdTable(stmt.getSQL());
          const csv = table ? csvByTable.get(table.toLowerCase()) : undefined;
          if (table && csv) {
            const rows = await importCsv(db, table, csv.text);
            imported.push({ table, path: csv.path, rows });
          }
        }
        const ms = performance.now() - started;
        setRun({
          status: "done",
          results,
          changes: db.getRowsModified(),
          imported,
          ms,
          scope,
        });
      } finally {
        db.close();
      }
    } catch (error) {
      setRun({
        status: "error",
        message: error instanceof Error ? error.message : String(error),
        scope,
      });
    }
  }, [store]);

  const mod = navigator.platform.toLowerCase().includes("mac") ? "⌘" : "Ctrl+";

  return (
    <>
      <FileBarSlot>
        <Button
          variant="outline"
          size="sm"
          className="h-7 text-xs"
          title={`Run the selection, or the whole file (${mod}Enter)`}
          disabled={run.status === "running"}
          data-testid="sql-pane-run-button"
          onClick={() => void execute()}
        >
          {run.status === "running" ? (
            <IconLoader2 className="size-3.5 animate-spin" />
          ) : (
            <IconPlayerPlay className="size-3.5" />
          )}
          Run
          <span className="sql-pane__shortcut">{mod}↵</span>
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={cn(ui.paneToolbarBtn, "sql-pane__results-toggle")}
          data-active={showResults || undefined}
          aria-pressed={showResults}
          aria-label={showResults ? "Hide results" : "Show results"}
          title={showResults ? "Hide results" : "Show results"}
          data-testid="sql-pane-results-toggle-button"
          onClick={() => setShowResults((v) => !v)}
        >
          {showResults ? (
            <IconTable aria-hidden className="pane-icon" />
          ) : (
            <IconTableOff aria-hidden className="pane-icon" />
          )}
        </Button>
      </FileBarSlot>
      <ResizableGroup orientation="vertical">
        <ResizablePanel id="sql-source" defaultSize="60%" minSize="120px">
          <LazyCodeEditor
            path={`${id}.sql`}
            language="sql"
            aria-label="SQL source"
            data-testid="sql-pane-source-input"
            autoFocus={focusOnMount}
            defaultValue={text}
            apiRef={apiRef}
            onRun={() => void execute()}
            completions={completions}
            onChange={(value) => {
              textRef.current = value;
              setText(value);
              save(value);
            }}
          />
        </ResizablePanel>
        {showResults ? (
          <>
            <ResizableHandle />
            <ResizablePanel id="sql-results" defaultSize="40%" minSize="80px">
              <SqlResults run={run} mod={mod} />
            </ResizablePanel>
          </>
        ) : null}
      </ResizableGroup>
    </>
  );
}

function SqlResults({ run, mod }: { run: RunState; mod: string }) {
  if (run.status === "idle" || run.status === "running") {
    return (
      <div
        className="bg-app-panel flex h-full items-center justify-center p-4"
        data-testid="sql-pane-idle-message"
      >
        <p className={cn(ui.help, "max-w-sm text-center")}>
          {run.status === "running"
            ? "Running…"
            : `Press ${mod}Enter or Run. The selection — or the whole file — runs in a fresh in-memory SQLite database. Type CREATE TABLE to load a CSV from the workspace.`}
        </p>
      </div>
    );
  }
  if (run.status === "error") {
    return (
      <div className="bg-app-panel h-full overflow-auto p-4">
        <p
          className="text-app-error flex items-start gap-2 font-mono text-[12px]"
          data-testid="sql-pane-error-message"
        >
          <IconAlertTriangle className="mt-0.5 size-4 shrink-0" />
          {run.message}
        </p>
      </div>
    );
  }
  const summary = `${run.scope === "selection" ? "Selection" : "File"} ran in ${
    run.ms < 1 ? "<1" : Math.round(run.ms)
  } ms · ${run.results.length} result ${run.results.length === 1 ? "set" : "sets"} · ${
    run.changes
  } ${run.changes === 1 ? "row" : "rows"} changed${run.imported
    .map(
      (i) =>
        ` · ${i.rows.toLocaleString()} ${i.rows === 1 ? "row" : "rows"} from ${i.path}`,
    )
    .join("")}`;
  return (
    <div
      className="bg-app-panel flex h-full min-h-0 flex-col"
      data-testid="sql-pane-results"
    >
      <div
        className={cn(
          ui.meta,
          "border-app-border shrink-0 border-b px-3 py-1.5",
        )}
        data-testid="sql-pane-summary-message"
      >
        {summary}
      </div>
      <div className="min-h-0 flex-1 space-y-4 overflow-auto p-3">
        {run.results.length === 0 ? (
          <p className={ui.help}>No statement returned rows.</p>
        ) : (
          run.results.map((result, i) => (
            <ResultTable key={i} result={result} index={i} />
          ))
        )}
      </div>
    </div>
  );
}

function ResultTable({
  result,
  index,
}: {
  result: QueryExecResult;
  index: number;
}) {
  const rows = result.values;
  return (
    <div data-testid={`sql-pane-result-${index + 1}-table`}>
      <div className={cn(ui.meta, "mb-1")}>
        Result {index + 1} · {rows.length} {rows.length === 1 ? "row" : "rows"}
        {rows.length > MAX_ROWS ? ` (showing ${MAX_ROWS})` : ""}
      </div>
      <div className="border-app-border overflow-auto rounded-md border">
        <table className="w-full border-collapse font-mono text-[12px]">
          <thead className="bg-app-sidebar sticky top-0">
            <tr>
              {result.columns.map((c, ci) => (
                <th
                  key={ci}
                  className="border-app-border text-app-bright border-b px-2 py-1 text-left font-semibold"
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, MAX_ROWS).map((row, ri) => (
              <tr key={ri} className="odd:bg-app-bg/50">
                {row.map((cell, ci) => (
                  <td
                    key={ci}
                    className={cn(
                      "border-app-border max-w-[28rem] truncate border-b px-2 py-1",
                      cell === null
                        ? "text-app-dim italic"
                        : typeof cell === "number"
                          ? "text-app-warn text-right tabular-nums"
                          : "text-app-text",
                    )}
                  >
                    {cell === null
                      ? "NULL"
                      : cell instanceof Uint8Array
                        ? `<blob ${cell.byteLength} B>`
                        : String(cell)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
