/**
 * CSV files as SQLite tables in the SQL pane.
 *
 * A `-- @csv <path>` comment right above a `CREATE TABLE` binds that table to
 * a workspace CSV: on Run, the table is created as written, then filled with
 * the file's rows. The SQL pane's autocomplete writes both for you — header
 * row → column names, sampled values → column types.
 */
import type { Database } from "sql.js";

export type CsvColumnType = "INTEGER" | "REAL" | "TEXT";

export type CsvColumn = { name: string; type: CsvColumnType };

export type CsvShape = {
  /** Column names (SQL-safe, unique) and inferred types, in file order. */
  columns: CsvColumn[];
  /** False when the first row looked like data — columns are then c1, c2, …. */
  hasHeader: boolean;
};

/** Rows sampled to infer types; the rest of the file is not read for this. */
const SAMPLE_ROWS = 500;

const INTEGER_RE = /^[-+]?(0|[1-9]\d*)$/;
const REAL_RE = /^[-+]?(0|[1-9]\d*)?(\.\d+)?([eE][-+]?\d+)?$/;
const BOOL_RE = /^(true|false)$/i;

/** SQLite keywords that cannot stand as bare identifiers. */
const KEYWORDS = new Set(
  (
    "abort action add after all alter always analyze and as asc attach " +
    "autoincrement before begin between by cascade case cast check collate " +
    "column commit conflict constraint create cross current current_date " +
    "current_time current_timestamp database default deferrable deferred " +
    "delete desc detach distinct do drop each else end escape except " +
    "exclude exclusive exists explain fail filter first following for " +
    "foreign from full generated glob group groups having if ignore " +
    "immediate in index indexed initially inner insert instead intersect " +
    "into is isnull join key last left like limit match materialized " +
    "natural no not nothing notnull null nulls of offset on or order others " +
    "outer over partition plan pragma preceding primary query raise range " +
    "recursive references regexp reindex release rename replace restrict " +
    "returning right rollback row rows savepoint select set table temp " +
    "temporary then ties to transaction trigger unbounded union unique " +
    "update using vacuum values view virtual when where window with without"
  ).split(" "),
);

/** `Order Date` → `order_date`; `2024 sales` → `t_2024_sales`; `` → `col`. */
export function sqlName(raw: string, fallback = "col") {
  const base = raw
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  if (!base) return fallback;
  return /^\d/.test(base) ? `t_${base}` : base;
}

/** Quotes an identifier only when it needs it (keyword or odd characters). */
export function quoteIdent(name: string) {
  return /^[a-z_][a-z0-9_]*$/i.test(name) && !KEYWORDS.has(name.toLowerCase())
    ? name
    : `"${name.replace(/"/g, '""')}"`;
}

/** Table name for a CSV file: its name without `.csv`, made SQL-safe. */
export function tableNameFor(fileName: string) {
  return sqlName(fileName.replace(/\.[^.]+$/, ""), "data");
}

/** Header cells → SQL-safe, unique column names (`name`, `name_2`, …). */
function columnNames(header: string[]) {
  const seen = new Map<string, number>();
  return header.map((cell, i) => {
    const base = sqlName(cell, `c${i + 1}`);
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    return n === 1 ? base : `${base}_${n}`;
  });
}

function isNumeric(cell: string) {
  return cell !== "" && cell !== "." && REAL_RE.test(cell) && /\d/.test(cell);
}

function inferType(values: string[]): CsvColumnType {
  const filled = values.map((v) => v.trim()).filter((v) => v !== "");
  if (filled.length === 0) return "TEXT";
  if (filled.every((v) => INTEGER_RE.test(v) || BOOL_RE.test(v)))
    return "INTEGER";
  // `00501` (zip codes, ids) fails both: it stays TEXT and keeps its zeros.
  if (filled.every((v) => INTEGER_RE.test(v) || isNumeric(v))) return "REAL";
  return "TEXT";
}

async function parseCsv(text: string, preview?: number) {
  const { default: Papa } = await import("papaparse");
  return Papa.parse<string[]>(text, { skipEmptyLines: "greedy", preview }).data;
}

/** Reads the header and a sample of rows to name and type the columns. */
export async function inferCsvShape(text: string): Promise<CsvShape> {
  const rows = await parseCsv(text, SAMPLE_ROWS + 1);
  const first = rows[0] ?? [];
  // A first row of only numbers is data, not a header.
  const hasHeader = !(
    first.length > 0 && first.every((c) => isNumeric(c.trim()))
  );
  const width = Math.max(0, ...rows.map((r) => r.length));
  const header = hasHeader
    ? Array.from({ length: width }, (_, i) => first[i] ?? "")
    : Array.from({ length: width }, (_, i) => `c${i + 1}`);
  const body = hasHeader ? rows.slice(1) : rows;
  const names = columnNames(header);
  return {
    hasHeader,
    columns: names.map((name, i) => ({
      name,
      type: inferType(body.map((r) => r[i] ?? "")),
    })),
  };
}

/** The `-- @csv` comment and `CREATE TABLE` the autocomplete inserts. */
export function createTableSql(
  path: string,
  table: string,
  columns: CsvColumn[],
) {
  const width = Math.max(...columns.map((c) => quoteIdent(c.name).length));
  const body = columns
    .map((c) => `  ${quoteIdent(c.name).padEnd(width)} ${c.type}`)
    .join(",\n");
  return `-- @csv ${path}\nCREATE TABLE ${quoteIdent(table)} (\n${body}\n);`;
}

const BINDING_RE =
  /--[ \t]*@csv[ \t]+([^\r\n]+?)[ \t]*\r?\n\s*CREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?("(?:[^"]|"")+"|`[^`]+`|\[[^\]]+\]|[\w$]+)/gi;

/** Strips the quotes off a SQL identifier as written. */
function unquote(ident: string) {
  const q = ident[0];
  if (q === '"') return ident.slice(1, -1).replace(/""/g, '"');
  if (q === "`" || q === "[") return ident.slice(1, -1);
  return ident;
}

/** Every `-- @csv <path>` + `CREATE TABLE <name>` pair in a script. */
export function findCsvBindings(sql: string) {
  const out: { table: string; path: string }[] = [];
  for (const m of sql.matchAll(BINDING_RE)) {
    out.push({ table: unquote(m[2]), path: m[1] });
  }
  return out;
}

/** Name of the table a `CREATE TABLE` statement makes, or null. */
export function createdTable(statement: string) {
  const m = statement
    .replace(/^(\s|--[^\n]*\n?|\/\*[\s\S]*?\*\/)*/, "")
    .match(
      /^CREATE\s+(?:TEMP(?:ORARY)?\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?("(?:[^"]|"")+"|`[^`]+`|\[[^\]]+\]|[\w$]+)/i,
    );
  return m ? unquote(m[1]) : null;
}

/**
 * Fills `table` (already created) with every row of the CSV. Columns match
 * by name (header cell → SQL-safe name); table columns with no CSV column
 * get NULL. Empty cells become NULL, and `true` / `false` become 1 / 0 in
 * number columns. Returns the number of rows inserted.
 */
export async function importCsv(db: Database, table: string, text: string) {
  const shape = await inferCsvShape(text);
  const rows = await parseCsv(text);
  const body = shape.hasHeader ? rows.slice(1) : rows;
  const info = db.exec(`PRAGMA table_info(${quoteIdent(table)})`)[0];
  if (!info) throw new Error(`@csv: table "${table}" does not exist`);
  const nameAt = info.columns.indexOf("name");
  const typeAt = info.columns.indexOf("type");
  const target = info.values.map((r) => ({
    name: String(r[nameAt]),
    numeric: /INT|REAL|FLOA|DOUB|NUM|DEC|BOOL/i.test(String(r[typeAt] ?? "")),
  }));
  const csvIndex = new Map(shape.columns.map((c, i) => [c.name, i]));
  const sources = target.map(
    (col) => csvIndex.get(sqlName(col.name)) ?? csvIndex.get(col.name),
  );
  if (sources.every((s) => s === undefined)) {
    throw new Error(
      `@csv: no column of "${table}" matches the CSV header (${shape.columns
        .map((c) => c.name)
        .join(", ")})`,
    );
  }
  const insert = db.prepare(
    `INSERT INTO ${quoteIdent(table)} (${target
      .map((c) => quoteIdent(c.name))
      .join(", ")}) VALUES (${target.map(() => "?").join(", ")})`,
  );
  // A savepoint, not BEGIN: it also works inside the script's own transaction.
  db.exec("SAVEPOINT csv_import");
  try {
    for (const row of body) {
      insert.run(
        target.map((col, i) => {
          const at = sources[i];
          const cell = at === undefined ? "" : (row[at] ?? "");
          const trimmed = cell.trim();
          if (trimmed === "") return null;
          if (!col.numeric) return cell;
          if (BOOL_RE.test(trimmed)) return /^true$/i.test(trimmed) ? 1 : 0;
          // The column's affinity turns numeric text into a number.
          return trimmed;
        }),
      );
    }
    db.exec("RELEASE csv_import");
  } catch (error) {
    db.exec("ROLLBACK TO csv_import; RELEASE csv_import");
    throw error;
  } finally {
    insert.free();
  }
  return body.length;
}
