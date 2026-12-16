/**
 * Fake data: the column kinds the CSV and JSON editors' "Fake data" dialog
 * offers, the generator that turns a list of columns into CSV text or a
 * JSON array, and the per-file memory of the last setup used. Faker
 * (English locale) loads only when rows are generated.
 */
import Papa from "papaparse";

export type FakeKind =
  | "rowNumber"
  | "fullName"
  | "firstName"
  | "lastName"
  | "email"
  | "phone"
  | "jobTitle"
  | "sex"
  | "city"
  | "country"
  | "street"
  | "zipCode"
  | "latitude"
  | "longitude"
  | "company"
  | "department"
  | "product"
  | "price"
  | "integer"
  | "decimal"
  | "boolean"
  | "date"
  | "dateSequence"
  | "time"
  | "month"
  | "word"
  | "sentence"
  | "uuid"
  | "list";

/** What the generator writes: CSV text, or a JSON array of objects. */
export type FakeFormat = "csv" | "json";

/** Which extra settings a kind takes. */
export type FakeOptions =
  "range" | "decimal" | "dates" | "start" | "times" | "list";

export const FAKE_KINDS: ReadonlyArray<{
  id: FakeKind;
  label: string;
  group: string;
  /** One value it makes, shown in the picker. */
  example: string;
  options?: FakeOptions;
}> = [
  {
    id: "rowNumber",
    label: "Row number",
    group: "Numbers",
    example: "1, 2, 3…",
  },
  {
    id: "integer",
    label: "Whole number",
    group: "Numbers",
    example: "42",
    options: "range",
  },
  {
    id: "decimal",
    label: "Decimal number",
    group: "Numbers",
    example: "67.25",
    options: "decimal",
  },
  {
    id: "price",
    label: "Price",
    group: "Numbers",
    example: "129.00",
    options: "range",
  },
  { id: "boolean", label: "Yes / no", group: "Numbers", example: "true" },
  {
    id: "list",
    label: "Pick from a list",
    group: "Numbers",
    example: "A, B or C",
    options: "list",
  },
  {
    id: "fullName",
    label: "Full name",
    group: "Person",
    example: "Ada Lovelace",
  },
  { id: "firstName", label: "First name", group: "Person", example: "Ada" },
  { id: "lastName", label: "Last name", group: "Person", example: "Lovelace" },
  { id: "email", label: "Email", group: "Person", example: "ada@example.com" },
  { id: "phone", label: "Phone", group: "Person", example: "555-0100" },
  { id: "jobTitle", label: "Job title", group: "Person", example: "Engineer" },
  { id: "sex", label: "Sex", group: "Person", example: "female" },
  { id: "city", label: "City", group: "Place", example: "Lisbon" },
  { id: "country", label: "Country", group: "Place", example: "Japan" },
  {
    id: "street",
    label: "Street address",
    group: "Place",
    example: "12 Main St",
  },
  { id: "zipCode", label: "Zip code", group: "Place", example: "90210" },
  { id: "latitude", label: "Latitude", group: "Place", example: "13.75" },
  { id: "longitude", label: "Longitude", group: "Place", example: "100.5" },
  { id: "company", label: "Company", group: "Business", example: "Acme Inc" },
  {
    id: "department",
    label: "Department",
    group: "Business",
    example: "Garden",
  },
  {
    id: "product",
    label: "Product",
    group: "Business",
    example: "Steel Chair",
  },
  {
    id: "date",
    label: "Random date",
    group: "Dates",
    example: "2026-03-14",
    options: "dates",
  },
  {
    id: "dateSequence",
    label: "Day after day",
    group: "Dates",
    example: "Jan 1, Jan 2…",
    options: "start",
  },
  {
    id: "time",
    label: "Random time",
    group: "Dates",
    example: "14:35",
    options: "times",
  },
  { id: "month", label: "Month", group: "Dates", example: "Mar" },
  { id: "word", label: "Word", group: "Text", example: "harbor" },
  { id: "sentence", label: "Sentence", group: "Text", example: "Lorem ipsum…" },
  { id: "uuid", label: "UUID", group: "Text", example: "3f2a…" },
];

export function fakeKindInfo(kind: FakeKind) {
  return FAKE_KINDS.find((k) => k.id === kind) ?? FAKE_KINDS[0];
}

/** One column of the fake table and its settings. */
export type FakeColumn = {
  id: string;
  name: string;
  kind: FakeKind;
  /** `range` / `decimal`: bounds. */
  min: number;
  max: number;
  /** `decimal`: digits after the point. */
  decimals: number;
  /** `dates` / `start`: ISO dates (`yyyy-mm-dd`). */
  from: string;
  to: string;
  /** `times`: 24-hour clock times (`HH:MM`), a window within one day. */
  timeFrom: string;
  timeTo: string;
  /** `times`: write seconds too (`HH:MM:SS`). */
  seconds: boolean;
  /** `list`: comma-separated choices. */
  values: string;
};

/** Most rows one generation makes. */
export const MAX_FAKE_ROWS = 50_000;

const iso = (d: Date) => d.toISOString().slice(0, 10);
const pad = (n: number) => String(n).padStart(2, "0");

/** `"09:30"` → 570; null when it is not a clock time. */
function minutesOf(time: string) {
  const m = /^(\d{1,2}):(\d{2})/.exec(time.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

let nextId = 0;
export function newFakeColumn(name: string, kind: FakeKind): FakeColumn {
  const today = new Date();
  const yearAgo = new Date(today);
  yearAgo.setFullYear(today.getFullYear() - 1);
  nextId += 1;
  return {
    id: `f${Date.now().toString(36)}${nextId}`,
    name,
    kind,
    min: kind === "price" ? 5 : 0,
    max: kind === "price" ? 500 : 100,
    decimals: 2,
    from: iso(yearAgo),
    to: iso(today),
    timeFrom: "00:00",
    timeTo: "23:59",
    seconds: false,
    values: "A, B, C",
  };
}

/**
 * A kind guessed from a value already in the file, for a name that says
 * nothing (`foo` holding `42` → whole number). Null when the value doesn't
 * tell either.
 */
function guessFromSample(sample: unknown): FakeKind | null {
  if (typeof sample === "boolean") return "boolean";
  if (typeof sample === "number") {
    return Number.isInteger(sample) ? "integer" : "decimal";
  }
  if (typeof sample !== "string") return null;
  const v = sample.trim();
  if (!v) return null;
  if (/^(true|false)$/i.test(v)) return "boolean";
  if (/^-?\d+$/.test(v)) return "integer";
  if (/^-?\d*\.\d+$/.test(v)) return "decimal";
  if (/^\d{4}-\d{2}-\d{2}/.test(v)) return "date";
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(v)) return "time";
  if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) return "email";
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(v)) return "uuid";
  if (/\s/.test(v) && v.length > 24) return "sentence";
  return null;
}

/**
 * A kind guessed from a header name (`email` → Email, `age` → number…),
 * else from a sample value of that column, else a word.
 */
function guessKind(name: string, sample?: unknown): FakeKind {
  const n = name.toLowerCase();
  const rules: [RegExp, FakeKind][] = [
    [/^(id|#|no|row)$/, "rowNumber"],
    [/e-?mail/, "email"],
    [/first.?name/, "firstName"],
    [/last.?name|surname/, "lastName"],
    [/name/, "fullName"],
    [/phone|mobile|tel/, "phone"],
    [/job|title|role|position/, "jobTitle"],
    [/gender|sex/, "sex"],
    [/city|town/, "city"],
    [/country/, "country"],
    [/address|street/, "street"],
    [/zip|postal|postcode/, "zipCode"],
    [/^lat/, "latitude"],
    [/^(lng|lon)/, "longitude"],
    [/company|org/, "company"],
    [/dep(t|artment)/, "department"],
    [/product|item/, "product"],
    [/price|cost|amount|total|revenue|salary/, "price"],
    [/month/, "month"],
    [/date|day|created|updated/, "date"],
    [/time|clock/, "time"],
    [/uuid|guid/, "uuid"],
    [/active|enabled|done|is_|has_/, "boolean"],
    [/score|age|count|qty|quantity|hours|rating|level|number|num/, "integer"],
    [/note|comment|description|text/, "sentence"],
    [/class|group|type|category|status|team|grade/, "list"],
  ];
  return (
    rules.find(([re]) => re.test(n))?.[1] ?? guessFromSample(sample) ?? "word"
  );
}

/**
 * Columns to start the dialog with: the file's own header when it has one
 * (kinds guessed from the names, then from `samples`, the first row's
 * values by name), else a small people table.
 */
export function startingColumns(
  header: string[],
  samples: Record<string, unknown> = {},
): FakeColumn[] {
  const names = header.map((h) => h.trim()).filter(Boolean);
  if (names.length) {
    return names.map((n) => newFakeColumn(n, guessKind(n, samples[n])));
  }
  const score = newFakeColumn("score", "integer");
  score.min = 40;
  score.max = 100;
  const cls = newFakeColumn("class", "list");
  cls.values = "Class A, Class B, Class C";
  return [
    newFakeColumn("id", "rowNumber"),
    newFakeColumn("name", "fullName"),
    newFakeColumn("email", "email"),
    cls,
    score,
  ];
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** The choices of a `list` column, trimmed, empties dropped. */
export function listValues(values: string) {
  return values
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

/* ── Per-file memory ─────────────────────────────────────────────── */

/** The dialog's setup, kept per file so reopening it starts from here. */
export type FakeSetup = { columns: FakeColumn[]; rows: number };

const SETUP_KEY = (fileId: string) => `fake-data-setup:${fileId}`;
const KIND_IDS = new Set<string>(FAKE_KINDS.map((k) => k.id));

/** Saves the setup a file was last generated with (localStorage). */
export function rememberFakeSetup(fileId: string, setup: FakeSetup) {
  try {
    localStorage.setItem(SETUP_KEY(fileId), JSON.stringify(setup));
  } catch {
    // Storage full or blocked: the dialog just guesses next time.
  }
}

/**
 * The setup a file was last generated with, or null. Columns saved by an
 * older version get today's defaults for settings they lack; unknown kinds
 * are dropped.
 */
export function recallFakeSetup(fileId: string): FakeSetup | null {
  try {
    const raw = localStorage.getItem(SETUP_KEY(fileId));
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<FakeSetup>;
    if (!Array.isArray(data.columns)) return null;
    const columns = data.columns
      .filter(
        (c): c is FakeColumn =>
          !!c &&
          typeof c === "object" &&
          typeof c.name === "string" &&
          KIND_IDS.has(c.kind),
      )
      .map((c) => ({ ...newFakeColumn(c.name, c.kind), ...c }));
    const rows = Number(data.rows);
    return {
      columns,
      rows: Number.isFinite(rows) && rows >= 1 ? rows : 100,
    };
  } catch {
    return null;
  }
}

/**
 * Columns for a reopened dialog: the file's header as it is now, each
 * column keeping the kind and settings it was last generated with (matched
 * by name), and only columns new to the file guessed afresh. With no
 * header (an emptied file), the saved columns as they were.
 */
export function restoreColumns(
  header: string[],
  saved: FakeSetup | null,
  samples: Record<string, unknown> = {},
): FakeColumn[] {
  if (!saved?.columns.length) return startingColumns(header, samples);
  const names = header.map((h) => h.trim()).filter(Boolean);
  if (!names.length) return saved.columns;
  const byName = new Map(saved.columns.map((c) => [c.name.trim(), c]));
  return names.map(
    (n) => byName.get(n) ?? newFakeColumn(n, guessKind(n, samples[n])),
  );
}

/* ── Reading a JSON file's shape ──────────────────────────────────── */

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** `{ a: 1, b: { c: 2 } }` → `{ a: 1, "b.c": 2 }`; arrays stay whole. */
function flatten(
  obj: Record<string, unknown>,
  prefix = "",
  out: Record<string, unknown> = {},
) {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (isPlainObject(value) && Object.keys(value).length) {
      flatten(value, path, out);
    } else {
      out[path] = value;
    }
  }
  return out;
}

/**
 * What a JSON file holds, for the dialog: an array of objects gives its
 * first item's keys (nested ones as dotted paths, `address.city`), their
 * values as samples, and the item count. Anything else non-empty is
 * `content` only, so the dialog can say it will be replaced.
 */
export function jsonShape(text: string): {
  header: string[];
  samples: Record<string, unknown>;
  rows: number;
  hasContent: boolean;
} {
  const hasContent = text.trim() !== "";
  const none = { header: [], samples: {}, rows: 0, hasContent };
  if (!hasContent) return none;
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return none;
  }
  if (!Array.isArray(data)) return none;
  const first = data.find(isPlainObject);
  const samples = first ? flatten(first) : {};
  return {
    header: Object.keys(samples),
    samples,
    rows: data.length,
    hasContent,
  };
}

/**
 * For JSON: the first name that is both a value and a group of nested
 * values (`address` and `address.city`), which can't both be written.
 */
export function nestingClash(names: string[]): string | null {
  const paths = new Set(names.map((n) => n.trim()));
  for (const n of paths) {
    const parts = n.split(".");
    for (let i = 1; i < parts.length; i += 1) {
      const parent = parts.slice(0, i).join(".");
      if (paths.has(parent)) return parent;
    }
  }
  return null;
}

/** Sets `value` at a dotted `path` in `target`, making the groups on the way. */
function setPath(
  target: Record<string, unknown>,
  path: string,
  value: unknown,
) {
  const parts = path.split(".").filter(Boolean);
  let at = target;
  for (const part of parts.slice(0, -1)) {
    if (!isPlainObject(at[part])) at[part] = {};
    at = at[part] as Record<string, unknown>;
  }
  at[parts.at(-1) ?? path] = value;
}

/** Indents every line after the first: an item inside the top-level array. */
const indentItem = (json: string) => `  ${json.replace(/\n/g, "\n  ")}`;

/** Rows made between progress reports (and CSV-encoded together). */
const CHUNK_ROWS = 2_000;

/**
 * Generates `rows` rows of `columns`, in chunks so `onProgress` (0–1) can
 * report on a large run. Loads Faker on first use. The dialog runs it in
 * `fake-data-worker.ts`, off the main thread.
 *
 * - `csv`: CSV text with a header row.
 * - `json`: a pretty-printed array of objects. Numbers and yes / no values
 *   keep their JSON types (a price is a number, not `"129.00"`), and dotted
 *   names nest: `address.city` writes `{ "address": { "city": … } }`.
 */
export async function generateFake(
  columns: FakeColumn[],
  rows: number,
  format: FakeFormat,
  onProgress?: (done: number) => void,
) {
  const { faker } = await import("@faker-js/faker/locale/en");
  const count = Math.max(1, Math.min(MAX_FAKE_ROWS, Math.floor(rows)));

  const makers = columns.map(
    (col): ((i: number) => string | number | boolean) => {
      const lo = Math.min(col.min, col.max);
      const hi = Math.max(col.min, col.max);
      switch (col.kind) {
        case "rowNumber":
          return (i) => i + 1;
        case "fullName":
          return () => faker.person.fullName();
        case "firstName":
          return () => faker.person.firstName();
        case "lastName":
          return () => faker.person.lastName();
        case "email":
          return () => faker.internet.email().toLowerCase();
        case "phone":
          return () => faker.phone.number();
        case "jobTitle":
          return () => faker.person.jobTitle();
        case "sex":
          return () => faker.person.sex();
        case "city":
          return () => faker.location.city();
        case "country":
          return () => faker.location.country();
        case "street":
          return () => faker.location.streetAddress();
        case "zipCode":
          return () => faker.location.zipCode();
        case "latitude":
          return () => faker.location.latitude();
        case "longitude":
          return () => faker.location.longitude();
        case "company":
          return () => faker.company.name();
        case "department":
          return () => faker.commerce.department();
        case "product":
          return () => faker.commerce.productName();
        case "price": {
          const price = () => faker.commerce.price({ min: lo, max: hi });
          return format === "json" ? () => Number(price()) : price;
        }
        case "integer":
          return () =>
            faker.number.int({ min: Math.ceil(lo), max: Math.floor(hi) });
        case "decimal": {
          const digits = Math.max(0, Math.min(6, Math.floor(col.decimals)));
          return () =>
            faker.number.float({ min: lo, max: hi, fractionDigits: digits });
        }
        case "boolean":
          return () => faker.datatype.boolean();
        case "date": {
          const parsedFrom = Date.parse(col.from);
          const parsedTo = Date.parse(col.to);
          const a = Number.isFinite(parsedFrom)
            ? parsedFrom
            : Date.now() - 365 * 864e5;
          const b = Number.isFinite(parsedTo) ? parsedTo : Date.now();
          const from = new Date(Math.min(a, b));
          const to = new Date(Math.max(a, b));
          return () => iso(faker.date.between({ from, to }));
        }
        case "dateSequence": {
          const start = Date.parse(col.from);
          const t0 = Number.isFinite(start) ? start : Date.now();
          return (i) => iso(new Date(t0 + i * 864e5));
        }
        case "time": {
          const a = minutesOf(col.timeFrom) ?? 0;
          const b = minutesOf(col.timeTo) ?? 24 * 60 - 1;
          // Seconds of the day, both ends included (the last minute in full).
          const lo = Math.min(a, b) * 60;
          const hi = Math.max(a, b) * 60 + 59;
          return () => {
            const t = faker.number.int({ min: lo, max: hi });
            const hh = pad(Math.floor(t / 3600));
            const mm = pad(Math.floor(t / 60) % 60);
            return col.seconds ? `${hh}:${mm}:${pad(t % 60)}` : `${hh}:${mm}`;
          };
        }
        case "month":
          return () => faker.helpers.arrayElement(MONTHS);
        case "word":
          return () => faker.word.noun();
        case "sentence":
          return () => faker.lorem.sentence();
        case "uuid":
          return () => faker.string.uuid();
        case "list": {
          const choices = listValues(col.values);
          return () =>
            choices.length ? faker.helpers.arrayElement(choices) : "";
        }
      }
    },
  );

  if (format === "json") {
    const names = columns.map((c) => c.name.trim());
    const items: string[] = [];
    for (let start = 0; start < count; start += CHUNK_ROWS) {
      const end = Math.min(count, start + CHUNK_ROWS);
      for (let i = start; i < end; i += 1) {
        const item: Record<string, unknown> = {};
        makers.forEach((make, c) => setPath(item, names[c]!, make(i)));
        items.push(indentItem(JSON.stringify(item, null, 2)));
      }
      onProgress?.(end / count);
    }
    return `[\n${items.join(",\n")}\n]\n`;
  }

  const parts = [Papa.unparse([columns.map((c) => c.name)])];
  for (let start = 0; start < count; start += CHUNK_ROWS) {
    const end = Math.min(count, start + CHUNK_ROWS);
    const data: (string | number | boolean)[][] = [];
    for (let i = start; i < end; i += 1) {
      data.push(makers.map((make) => make(i)));
    }
    parts.push(Papa.unparse(data));
    onProgress?.(end / count);
  }
  return `${parts.join("\r\n")}\n`;
}
