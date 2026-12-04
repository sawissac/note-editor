import { all, create, type MathNode } from "mathjs";

/**
 * `.math` files: plain text, one expression per line, evaluated top to
 * bottom with math.js. Variables and functions defined on one line are in
 * scope on every line below it. `//` and `#` start a comment; a line that
 * starts with `#` is a heading. The answers are never written into the
 * file — the editor paints them after each line as a `// answer: …` comment.
 *
 * Two names are filled in for every line unless the file assigns them itself:
 * `ans` (the previous answer) and `total` (the sum of the answers above it in
 * the same block — blocks are separated by blank lines and headings).
 */

const math = create(all, { number: "number" });

const parse = math.parse;
/** Most cells a matrix or range may have before evaluation refuses it. */
const MAX_CELLS = 1_000_000;

class TooBigError extends Error {}

/** Product of the sizes in `args` (`ones(3, 4)`, `zeros([3, 4])`). */
function requestedCells(args: unknown[]): number {
  let cells = 1;
  for (const arg of args) {
    const value =
      arg && typeof (arg as { toArray?: unknown }).toArray === "function"
        ? (arg as { toArray: () => unknown }).toArray()
        : arg;
    const sizes = Array.isArray(value) ? value.flat(Infinity) : [value];
    for (const size of sizes) {
      const n = Number(size);
      if (Number.isFinite(n) && n > 0) cells *= n;
      else if (!Number.isFinite(n) && typeof size !== "string") return Infinity;
    }
  }
  return cells;
}

/**
 * Refuses a range that would hold millions of values (`1:1e9`,
 * `range(0, 1e9)`) before it is built. Its bounds are evaluated on their
 * own first — they are cheap — so names from the scope work too.
 */
function guardRanges(node: MathNode, scope: Map<string, unknown>) {
  const bounds = (parts: (MathNode | undefined)[]) => {
    const values = parts.map((part) =>
      part ? part.compile().evaluate(new Map(scope)) : undefined,
    );
    const [start, end, step = 1] = values as number[];
    if ([start, end, step].every((v) => typeof v === "number")) {
      if (step === 0 || Math.abs((end - start) / step) > MAX_CELLS) {
        throw tooBig();
      }
    }
  };
  node.traverse((child) => {
    if (child.type === "RangeNode") {
      const r = child as unknown as {
        start: MathNode;
        end: MathNode;
        step: MathNode | null;
      };
      bounds([r.start, r.end, r.step ?? undefined]);
    } else if (
      child.type === "FunctionNode" &&
      (child as unknown as { fn: { name?: string } }).fn.name === "range"
    ) {
      bounds((child as unknown as { args: MathNode[] }).args);
    }
  });
}

const tooBig = () =>
  new TooBigError("Too big — over a million values would freeze the page");

/**
 * Wraps a matrix builder so a request for millions of cells
 * (`ones(10000, 10000)`) fails fast instead of freezing or crashing the tab.
 */
function guardSize<F extends (...args: never[]) => unknown>(fn: F): F {
  return ((...args: never[]) => {
    if (requestedCells(args) > MAX_CELLS) throw tooBig();
    return fn(...args);
  }) as F;
}

const unguarded = {
  ones: math.ones,
  zeros: math.zeros,
  identity: math.identity,
};

// Keep the shared instance intact (`import` could replace a built-in,
// `createUnit` would leak into every file) and keep evaluation bounded.
math.import(
  {
    import: () => {
      throw new Error("import is disabled in .math files");
    },
    createUnit: () => {
      throw new Error("createUnit is disabled in .math files");
    },
    ones: guardSize(unguarded.ones as never),
    zeros: guardSize(unguarded.zeros as never),
    identity: guardSize(unguarded.identity as never),
  },
  { override: true },
);

/** Names the evaluator fills in for each line. */
export const IMPLICIT_NAMES = ["ans", "total"] as const;

export type MathAnswer = {
  /** What the comment shows (`1,234.5`, `3.1 mile`, `ƒ f(x)`). */
  display: string;
  /** What the copy button puts on the clipboard (no separators). */
  copy: string;
  /** Word before the value: `answer`, or the assigned variable's name. */
  label: string;
  /** An assignment of a plain literal (`rate = 0.07`) — the answer only echoes it. */
  echo: boolean;
  /** Raw value, kept so totals can add it. */
  value: unknown;
};

/**
 * A curve to draw: `f(x) = …` (a one-parameter function) or any line that
 * uses an undefined `x` (`sin(x) * x`, `y = 2x + 1`).
 */
export type GraphCurve = {
  /** 0-based line that defines it. */
  line: number;
  /** What it is called on the legend: `f`, `y`. */
  name: string;
  /** The line as written (`f(x) = x^2 + 1`, `y = sin(x)`). */
  label: string;
  /** y for an x; NaN where it is undefined (gaps, poles, complex). */
  fn: (x: number) => number;
};

export type LineResult =
  | { type: "none" }
  | { type: "value"; answer: MathAnswer; curve?: GraphCurve }
  | { type: "graph"; curve: GraphCurve }
  | ({ type: "error" } & MathError);

export type ScopeEntry = {
  name: string;
  display: string;
  copy: string;
  isFunction: boolean;
  /** 0-based line that last assigned it. */
  line: number;
};

export type BlockTotal = {
  /** 0-based first and last line of the block. */
  start: number;
  end: number;
  answer: MathAnswer | null;
};

export type MathRun = {
  lines: LineResult[];
  /** Every drawable line, in file order. */
  curves: GraphCurve[];
  scope: ScopeEntry[];
  /** One per block, in order. */
  blocks: BlockTotal[];
};

/**
 * The expression part of a line and its comment. A `//` or `#` inside a
 * string literal does not start a comment.
 */
export function splitComment(line: string): { code: string; comment: string } {
  let quote: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quote) {
      if (ch === "\\") i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "#" || (ch === "/" && line[i + 1] === "/")) {
      return { code: line.slice(0, i), comment: line.slice(i) };
    }
  }
  return { code: line, comment: "" };
}

/** `20% of 50` → `20% * 50`: math.js knows `%` but not `of`. */
function sugar(code: string) {
  return code.replace(/%\s*of\b/g, "% *");
}

const NUMBER_FORMAT = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 10,
});

function formatValue(value: unknown): { display: string; copy: string } | null {
  if (value === undefined || value === null) return null;
  const type = math.typeOf(value);
  if (type === "ResultSet") {
    const entries = (value as { entries: unknown[] }).entries;
    return formatValue(entries[entries.length - 1]);
  }
  if (type === "function") {
    const fn = value as { syntax?: string; name?: string };
    const sig = fn.syntax ?? `${fn.name || "function"}(…)`;
    return { display: `ƒ ${sig}`, copy: sig };
  }
  if (type === "number") {
    const n = value as number;
    if (Number.isNaN(n)) return { display: "NaN", copy: "NaN" };
    if (!Number.isFinite(n)) {
      const s = n > 0 ? "∞" : "−∞";
      return { display: s, copy: n > 0 ? "Infinity" : "-Infinity" };
    }
    const copy = math.format(n, { precision: 14 });
    const clean = Number(copy);
    const abs = Math.abs(clean);
    const plain = clean === 0 || (abs >= 1e-6 && abs < 1e15);
    return {
      display: plain
        ? NUMBER_FORMAT.format(clean)
        : math.format(n, { precision: 10 }),
      copy,
    };
  }
  const copy = math.format(value, { precision: 14 });
  let display = math.format(value, { precision: 10 });
  if (display.length > 80) display = `${display.slice(0, 79)}…`;
  return { display, copy };
}

/** `Unexpected end of expression (char 5)` → `Unexpected end of expression`. */
function cleanError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/\s*\(char \d+\)\s*$/, "") || "Invalid expression";
}

/** A one-click repair offered next to an error. */
export type MathFix =
  | { kind: "replace"; label: string; from: string; to: string }
  | { kind: "append"; label: string; text: string };

export type MathError = {
  /** Plain-words message shown after the line. */
  message: string;
  /** What to do about it, when there is something to say. */
  hint?: string;
  fix?: MathFix;
  /** math.js's own wording, for the tooltip. */
  detail: string;
};

/** Edit distance, capped: enough to spot a typo (`prise` → `price`). */
function distance(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cur = row[j];
      row[j] = Math.min(
        row[j] + 1,
        row[j - 1] + 1,
        prev + (a[i - 1].toLowerCase() === b[j - 1].toLowerCase() ? 0 : 1),
      );
      prev = cur;
    }
  }
  return row[b.length];
}

/** The closest of `names` to `word` (a typo away), or null. */
function closest(word: string, names: Iterable<string>) {
  const limit = word.length <= 3 ? 1 : 2;
  let best: string | null = null;
  let bestDistance = limit + 1;
  for (const name of names) {
    if (name === word) continue;
    // A name that extends or trims the typo (`sqr` → sqrt) wins ties.
    const prefix = name.startsWith(word) || word.startsWith(name);
    const d = distance(word, name) - (prefix ? 0.5 : 0);
    if (d < bestDistance) {
      best = name;
      bestDistance = d;
    }
  }
  return best;
}

/** Built-in function names, for "did you mean" on an unknown call. */
let functionNames: string[] | null = null;
function builtInFunctions() {
  functionNames ??= Object.keys(math).filter(
    (k) =>
      /^[a-z][A-Za-z0-9]*$/.test(k) && typeof (math as never)[k] === "function",
  );
  return functionNames;
}

const CONSTANT_NAMES = ["pi", "e", "tau", "phi", "i", "Infinity", "NaN"];

/**
 * math.js's error in plain words, with a hint and — for a typo or a missing
 * bracket — a fix that can be applied with one click.
 */
function explainError(
  error: unknown,
  code: string,
  names: Iterable<string>,
): MathError {
  const detail = cleanError(error);
  if (error instanceof RangeError && /call stack/i.test(error.message)) {
    return {
      message: "This keeps calling itself forever",
      hint: "A function that uses itself needs a case that stops.",
      detail,
    };
  }
  if (error instanceof TooBigError) {
    return {
      message: detail,
      hint: "Try fewer rows or a smaller range.",
      detail,
    };
  }
  let m = /^Undefined symbol (\S+)$/.exec(detail);
  if (m) {
    const name = m[1];
    const match =
      closest(name, names) ??
      closest(name, CONSTANT_NAMES) ??
      closest(name, builtInFunctions());
    return {
      message: `Unknown name “${name}”`,
      hint: match ? undefined : `Name it on a line above: ${name} = …`,
      fix: match
        ? { kind: "replace", label: `Use ${match}`, from: name, to: match }
        : undefined,
      detail,
    };
  }
  m = /^Undefined function (\S+)$/.exec(detail);
  if (m) {
    const name = m[1];
    const match = closest(name, [...names, ...builtInFunctions()]);
    return {
      message: `No function called “${name}”`,
      hint: match ? undefined : `Define it first: ${name}(x) = …`,
      fix: match
        ? { kind: "replace", label: `Use ${match}`, from: name, to: match }
        : undefined,
      detail,
    };
  }
  if (/^Parenthesis \) expected/.test(detail)) {
    const open = (code.match(/\(/g) ?? []).length;
    const close = (code.match(/\)/g) ?? []).length;
    const missing = Math.max(1, open - close);
    return {
      message:
        missing === 1 ? "Missing a closing )" : `Missing ${missing} closing )`,
      fix: {
        kind: "append",
        label: `Add ${")".repeat(missing)}`,
        text: ")".repeat(missing),
      },
      detail,
    };
  }
  if (/\] expected/.test(detail)) {
    return {
      message: "Missing a closing ]",
      fix: { kind: "append", label: "Add ]", text: "]" },
      detail,
    };
  }
  if (/^Unexpected end of expression/.test(detail)) {
    return {
      message: "The line stops too soon",
      hint: "Finish the sum after the last sign.",
      detail,
    };
  }
  if (/^Units do not match/.test(detail)) {
    return {
      message: "These units can't be mixed",
      hint: "Use units of the same kind, like km and mile.",
      detail,
    };
  }
  m = /^Too (many|few) arguments in function (\S+) \(expected: (\d+)/.exec(
    detail,
  );
  if (m) {
    const n = Number(m[3]);
    return {
      message: `${m[2]} takes ${n} ${n === 1 ? "value" : "values"}`,
      hint:
        m[1] === "many" ? "Remove the extra ones." : "Add the missing ones.",
      detail,
    };
  }
  m = /^Cannot convert "(.*)" to a number$/.exec(detail);
  if (m) return { message: `“${m[1]}” is text, not a number`, detail };
  m = /^Unexpected type of argument in function (\S+)/.exec(detail);
  if (m) {
    return { message: `${m[1]} can't use this kind of value`, detail };
  }
  if (/^(Value expected|Unexpected operator)/.test(detail)) {
    return {
      message: "Two signs in a row",
      hint: "Put a number or name between them.",
      detail,
    };
  }
  if (/^Unexpected/.test(detail)) {
    return { message: "Something here doesn't read as math", detail };
  }
  return { message: detail, detail };
}

const ADDABLE = new Set(["number", "BigNumber", "Fraction", "Unit", "Complex"]);

/** A block whose answers cannot be added up (cm + kg). */
const MIXED = Symbol("mixed");

/** `a + b`; {@link MIXED} once two answers in a block do not add. */
function addInto(sum: unknown, value: unknown): unknown {
  if (sum === MIXED || !ADDABLE.has(math.typeOf(value))) return sum;
  if (sum === null) return value;
  try {
    return math.add(sum as never, value as never);
  } catch {
    return MIXED;
  }
}

function usesName(node: MathNode, name: string) {
  return (
    node.filter(
      (n) => "name" in n && n.type === "SymbolNode" && n.name === name,
    ).length > 0
  );
}

/** True for a heading (`# Budget`) or a blank line: both end a block. */
export function isBlockBreak(line: string) {
  const trimmed = line.trim();
  return trimmed === "" || trimmed.startsWith("#");
}

function toAnswer(
  value: unknown,
  label: string,
  echo: boolean,
): MathAnswer | null {
  const formatted = formatValue(value);
  return formatted ? { ...formatted, label, echo, value } : null;
}

/** A math.js result as a plain number for plotting; NaN when it is not one. */
function toPlotNumber(value: unknown): number {
  if (typeof value === "number") return value;
  switch (math.typeOf(value)) {
    case "BigNumber":
    case "Fraction":
      return math.number(value as never) as number;
    case "Complex": {
      const { re, im } = value as { re: number; im: number };
      return Math.abs(im) < 1e-12 ? re : NaN;
    }
    case "boolean":
      return value ? 1 : 0;
    default:
      return NaN;
  }
}

/** The curve of `f(x) = …`, calling the function math.js built. */
function functionCurve(
  value: unknown,
  name: string,
  label: string,
  line: number,
): GraphCurve | undefined {
  if (typeof value !== "function") return undefined;
  const f = value as (x: number) => unknown;
  return {
    line,
    name,
    label,
    fn: (x) => {
      try {
        return toPlotNumber(f(x));
      } catch {
        return NaN;
      }
    },
  };
}

/**
 * The curve of a line that uses `x` (`x^2 - 4`, `y = sin(x)`): evaluated
 * with the names defined above it and `x` filled in.
 */
function expressionCurve(
  node: MathNode,
  scope: Map<string, unknown>,
  label: string,
  line: number,
): GraphCurve | null {
  const assign = node as unknown as { object?: MathNode; value?: MathNode };
  const isAssign =
    node.type === "AssignmentNode" && assign.object?.type === "SymbolNode";
  const body = isAssign ? assign.value! : node;
  if (body.type === "FunctionAssignmentNode") return null;
  const name = isAssign
    ? (assign.object as unknown as { name: string }).name
    : "y";
  const compiled = body.compile();
  const local = new Map(scope);
  return {
    line,
    name,
    label,
    fn: (x) => {
      local.set("x", x);
      try {
        return toPlotNumber(compiled.evaluate(local));
      } catch {
        return NaN;
      }
    },
  };
}

/** Evaluates every line of a `.math` file, top to bottom. */
export function runMath(text: string): MathRun {
  const lines = text.split("\n");
  const scope = new Map<string, unknown>();
  const assigned = new Map<string, number>();
  const results: LineResult[] = [];
  const blocks: BlockTotal[] = [];
  const curves: GraphCurve[] = [];
  let ans: unknown = undefined;
  let sum: unknown = null;
  let blockStart = 0;

  const closeBlock = (end: number) => {
    if (end >= blockStart) {
      blocks.push({
        start: blockStart,
        end,
        answer:
          sum === null || sum === MIXED ? null : toAnswer(sum, "total", false),
      });
    }
  };

  lines.forEach((line, index) => {
    if (isBlockBreak(line)) {
      closeBlock(index - 1);
      sum = null;
      blockStart = index + 1;
      results.push({ type: "none" });
      return;
    }
    const code = sugar(splitComment(line).code).trim();
    if (!code) {
      results.push({ type: "none" });
      return;
    }
    if (!assigned.has("ans")) scope.set("ans", ans ?? 0);
    if (!assigned.has("total")) {
      scope.set("total", sum === null || sum === MIXED ? 0 : sum);
    }
    let node: MathNode | null = null;
    try {
      node = parse(code);
      guardRanges(node, scope);
      const value = node.compile().evaluate(scope);
      let label = "answer";
      let echo = false;
      if (node.type === "AssignmentNode") {
        const assign = node as unknown as {
          object: MathNode;
          index: unknown;
          value: MathNode;
        };
        if (assign.object.type === "SymbolNode" && !assign.index) {
          const name = (assign.object as unknown as { name: string }).name;
          label = name;
          assigned.set(name, index);
          echo = assign.value.type === "ConstantNode";
        }
      } else if (node.type === "FunctionAssignmentNode") {
        assigned.set((node as unknown as { name: string }).name, index);
        label = "function";
        echo = true;
      }
      const answer = toAnswer(value, label, echo);
      const fnNode = node as unknown as { params?: string[]; name?: string };
      const curve =
        node.type === "FunctionAssignmentNode" && fnNode.params?.length === 1
          ? functionCurve(value, fnNode.name ?? "f", code, index)
          : undefined;
      if (curve) curves.push(curve);
      results.push(
        answer ? { type: "value", answer, curve } : { type: "none" },
      );
      if (answer && math.typeOf(value) !== "function") {
        ans = value;
        if (!usesName(node, "total")) sum = addInto(sum, value);
      }
    } catch (error) {
      // `sin(x)` with no `x` defined is a curve, not a mistake.
      const curve =
        node && !scope.has("x") && /Undefined symbol x$/.test(String(error))
          ? expressionCurve(node, scope, code, index)
          : null;
      if (curve) {
        curves.push(curve);
        results.push({ type: "graph", curve });
      } else {
        results.push({
          type: "error",
          ...explainError(error, code, scope.keys()),
        });
      }
    }
  });
  closeBlock(lines.length - 1);

  const entries: ScopeEntry[] = [];
  for (const [name, line] of assigned) {
    const formatted = formatValue(scope.get(name));
    if (!formatted) continue;
    entries.push({
      name,
      ...formatted,
      isFunction: math.typeOf(scope.get(name)) === "function",
      line,
    });
  }
  entries.sort((a, b) => a.line - b.line);
  return { lines: results, scope: entries, blocks, curves };
}

/* ── Syntax colouring ─────────────────────────────────────────────── */

export type TokenType =
  | "number"
  | "string"
  | "operator"
  | "paren"
  | "function"
  | "variable"
  | "constant"
  | "unit"
  | "keyword"
  | "name"
  | "comment"
  | "heading"
  | "space";

export type Token = { text: string; type: TokenType };

const CONSTANTS = new Set([
  "pi",
  "e",
  "i",
  "tau",
  "phi",
  "Infinity",
  "NaN",
  "true",
  "false",
  "null",
  "ans",
  "total",
  "LN2",
  "LN10",
  "SQRT2",
]);
const KEYWORDS = new Set(["to", "in", "of", "mod", "and", "or", "not", "xor"]);

const unitCache = new Map<string, boolean>();
function isUnit(name: string) {
  let known = unitCache.get(name);
  if (known === undefined) {
    try {
      known = math.Unit.isValuelessUnit(name);
    } catch {
      known = false;
    }
    unitCache.set(name, known);
  }
  return known;
}

const RULES: Array<[RegExp, TokenType | "ident"]> = [
  [/\s+/y, "space"],
  [/"(?:[^"\\]|\\.)*"?|'(?:[^'\\]|\\.)*'?/y, "string"],
  [/0[xob][\da-f]+|(?:\d[\d_]*\.?\d*|\.\d+)(?:e[+-]?\d+)?/iy, "number"],
  [/[A-Za-z_$\u00C0-\uFFFF][\w$\u00C0-\uFFFF]*/y, "ident"],
  [/[()[\]{},;]/y, "paren"],
  [/[^\sA-Za-z\d_$"'()[\]{},;]+/y, "operator"],
];

/**
 * Colours one line. `variables` are names the file defines — they get their
 * own colour so a typo (an undefined name) stands out.
 */
export function tokenizeLine(
  line: string,
  variables: ReadonlySet<string>,
): Token[] {
  if (/^\s*#/.test(line)) return [{ text: line, type: "heading" }];
  const { code, comment } = splitComment(line);
  const tokens: Token[] = [];
  let pos = 0;
  while (pos < code.length) {
    let matched = false;
    for (const [re, type] of RULES) {
      re.lastIndex = pos;
      const m = re.exec(code);
      if (!m || !m[0]) continue;
      const text = m[0];
      let kind: TokenType;
      if (type !== "ident") kind = type;
      else if (KEYWORDS.has(text)) kind = "keyword";
      else if (variables.has(text)) kind = "variable";
      else if (CONSTANTS.has(text)) kind = "constant";
      else if (/^\s*\(/.test(code.slice(pos + text.length))) kind = "function";
      else if (isUnit(text)) kind = "unit";
      else kind = "name";
      tokens.push({ text, type: kind });
      pos += text.length;
      matched = true;
      break;
    }
    if (!matched) {
      tokens.push({ text: code[pos], type: "operator" });
      pos++;
    }
  }
  if (comment) tokens.push({ text: comment, type: "comment" });
  return tokens;
}

/* ── Copy / export ────────────────────────────────────────────────── */

/** The file with each answer written after its line as `// answer: …`. */
export function withAnswers(text: string, run: MathRun = runMath(text)) {
  const lines = text.split("\n");
  const width = Math.min(
    48,
    Math.max(
      0,
      ...lines.map((l, i) =>
        run.lines[i]?.type === "value" ? l.trimEnd().length : 0,
      ),
    ),
  );
  return lines
    .map((line, i) => {
      const result = run.lines[i];
      if (result?.type === "graph") return `${line.trimEnd()}  // graph`;
      if (result?.type !== "value") return line;
      const base = line.trimEnd();
      return `${base.padEnd(width)}  // ${result.answer.label}: ${result.answer.copy}`;
    })
    .join("\n");
}

/** Example lines offered in the side panel, labelled in plain words. */
export const MATH_EXAMPLES: ReadonlyArray<{ label: string; line: string }> = [
  { label: "Percent of a number", line: "20% of 250" },
  { label: "Add tax or a tip", line: "80 + 7%" },
  { label: "Convert units", line: "5 km to mile" },
  { label: "Temperature", line: "72 degF to degC" },
  { label: "Add up time", line: "2 hours + 45 minutes to minutes" },
  { label: "Square root", line: "sqrt(144)" },
  { label: "Your own formula", line: "f(x) = x^2 + 1" },
];

/* ── Autocomplete ─────────────────────────────────────────────────── */

export type SuggestionKind =
  "value" | "function" | "constant" | "unit" | "keyword";

export type Suggestion = {
  name: string;
  kind: SuggestionKind;
  /** Short note beside the name: a value, a category, `Unit`. */
  detail: string;
  /** Usage shown under the list for the highlighted entry. */
  syntax?: string;
  description?: string;
  example?: string;
};

/** Not offered: disabled above, or internals with no use in a sum. */
const HIDDEN = new Set([
  "import",
  "createUnit",
  "config",
  "typed",
  "reviver",
  "replacer",
  "help",
  "version",
]);

const KEYWORD_SUGGESTIONS: Suggestion[] = [
  {
    name: "to",
    kind: "keyword",
    detail: "Convert",
    syntax: "value to unit",
    description: "Converts a value to another unit.",
    example: "5 km to mile",
  },
  {
    name: "of",
    kind: "keyword",
    detail: "Percent",
    syntax: "p% of value",
    description: "Takes a percentage of a value.",
    example: "20% of 250",
  },
  {
    name: "total",
    kind: "keyword",
    detail: "Sum above",
    syntax: "total",
    description:
      "The sum of the answers above it, up to the last blank line or heading.",
    example: "total",
  },
  {
    name: "ans",
    kind: "keyword",
    detail: "Last answer",
    syntax: "ans",
    description: "The answer of the line above.",
    example: "ans * 2",
  },
];

let catalog: Suggestion[] | null = null;

/**
 * Every built-in name worth suggesting: math.js functions and constants
 * (with their embedded docs), units, and the file's own keywords. Built
 * once, on first use.
 */
export function suggestionCatalog(): Suggestion[] {
  if (catalog) return catalog;
  const out: Suggestion[] = [...KEYWORD_SUGGESTIONS];
  const seen = new Set(out.map((s) => s.name));
  for (const name of Object.keys(math)) {
    if (
      seen.has(name) ||
      HIDDEN.has(name) ||
      !/^[A-Za-z][A-Za-z0-9]*$/.test(name)
    )
      continue;
    let doc: {
      category?: string;
      syntax?: string[];
      description?: string;
      examples?: string[];
    };
    try {
      doc = (
        math.help as unknown as (n: string) => { toJSON: () => typeof doc }
      )(name).toJSON();
    } catch {
      continue;
    }
    seen.add(name);
    out.push({
      name,
      kind: doc.category === "Constants" ? "constant" : "function",
      detail: doc.category ?? "",
      syntax: typeof doc.syntax?.[0] === "string" ? doc.syntax[0] : undefined,
      // Some docs run sentences together ("integer.If").
      description:
        typeof doc.description === "string"
          ? doc.description.replace(/\.(?=[A-Z])/g, ". ")
          : undefined,
      example:
        typeof doc.examples?.[0] === "string" ? doc.examples[0] : undefined,
    });
  }
  for (const name of Object.keys(math.Unit.UNITS)) {
    if (seen.has(name)) continue;
    seen.add(name);
    out.push({ name, kind: "unit", detail: "Unit" });
  }
  catalog = out;
  return out;
}

/* ── LaTeX ────────────────────────────────────────────────────────── */

/** Escapes text for a LaTeX text context (`\text{…}`, headings, comments). */
function escapeTex(text: string) {
  return text.replace(/[\\{}$&#^_%~]/g, (ch) =>
    ch === "\\"
      ? "\\textbackslash{}"
      : ch === "^"
        ? "\\^{}"
        : ch === "~"
          ? "\\~{}"
          : `\\${ch}`,
  );
}

const texSymbolCache = new Map<string, string>();

/**
 * math.js writes an unknown multi-letter name as loose italics
 * (` price` → p·r·i·c·e); keep it one word instead. Greek letters,
 * constants and units keep math.js's own notation.
 */
function texHandler(node: MathNode): string | undefined {
  if (node.type === "OperatorNode") return percentTex(node);
  if (node.type !== "SymbolNode") return undefined;
  const name = (node as unknown as { name: string }).name;
  if (name.length < 2 || isUnit(name)) return undefined;
  let tex = texSymbolCache.get(name);
  if (tex === undefined) {
    const plain = new math.SymbolNode(name).toTex().trim();
    tex = plain.startsWith("\\") ? plain : `\\mathit{${name}}`;
    texSymbolCache.set(name, tex);
  }
  return tex;
}

type OpNode = MathNode & {
  fn: string;
  op: string;
  args: MathNode[];
  isPercentage?: boolean;
};

/**
 * math.js expands percentages (`a + 8%` → a + a·8/100); write them the way
 * they were typed: `a+8\%`, `20\%\cdot250`.
 */
function percentTex(node: MathNode): string | undefined {
  const op = node as OpNode;
  if (op.isPercentage) return `${nodeTex(op.args[0])}\\%`;
  if (op.fn !== "add" && op.fn !== "subtract") return undefined;
  const [base, scaled] = op.args as OpNode[];
  if (
    scaled?.type === "OperatorNode" &&
    scaled.fn === "multiply" &&
    (scaled.args[1] as OpNode)?.isPercentage &&
    scaled.args[0].toString() === base.toString()
  ) {
    return `${nodeTex(base)}${op.op}${nodeTex(scaled.args[1])}`;
  }
  return undefined;
}

const TEX_OPTIONS = {
  parenthesis: "keep",
  implicit: "hide",
  handler: texHandler,
} as const;

function nodeTex(node: MathNode) {
  return node.toTex(TEX_OPTIONS as never).trim();
}

/** An answer in LaTeX: `3.1~\mathrm{mile}`, `1.8\times10^{19}`. */
function answerTex(answer: MathAnswer): string {
  const type = math.typeOf(answer.value);
  if (type === "boolean" || type === "string") {
    return `\\text{${escapeTex(answer.copy.replace(/^"|"$/g, ""))}}`;
  }
  try {
    const text =
      type === "function"
        ? answer.copy
        : math.format(answer.value, { precision: 10 });
    return nodeTex(parse(text))
      .replace(/\\cdot10\^\{\+?(-?\d+)\}/g, "\\times10^{$1}")
      .replace(
        /(\d)e([+-]?)(\d+)/g,
        (_, d: string, sign: string, exp: string) =>
          `${d}\\times10^{${sign === "-" ? "-" : ""}${exp}}`,
      );
  } catch {
    return `\\text{${escapeTex(answer.display)}}`;
  }
}

/** One expression line as an `align*` row: `lhs &= rhs = answer`. */
/**
 * One line's LaTeX, split where the rows line up: `left = right`. Kept as
 * two parts so the alignment `&` is only ever added by the caller — a
 * matrix's own `&` column separators must survive the inline form.
 */
type TexRow = { left: string; right: string | null };

/** The row inside an `aligned` environment: `left &= right`. */
function alignedRow(row: TexRow) {
  return row.right === null ? `${row.left} &` : `${row.left} &= ${row.right}`;
}

function lineTex(code: string, result: LineResult): TexRow | null {
  let node: MathNode;
  try {
    node = parse(code);
  } catch {
    return null;
  }
  const answer = result.type === "value" ? result.answer : null;
  const shown =
    answer && answer.label !== "function" ? answerTex(answer) : null;
  if (node.type === "AssignmentNode") {
    const assign = node as unknown as { object: MathNode; value: MathNode };
    const rhs = nodeTex(assign.value);
    const tail = shown && !answer!.echo && shown !== rhs ? ` = ${shown}` : "";
    return { left: nodeTex(assign.object), right: `${rhs}${tail}` };
  }
  if (node.type === "FunctionAssignmentNode") {
    // `\mathrm{f}\left(x\right)=…` — split at the first `=` to align it.
    const tex = nodeTex(node);
    const at = tex.indexOf("=");
    return at > 0
      ? { left: tex.slice(0, at), right: tex.slice(at + 1) }
      : { left: tex, right: null };
  }
  const tex = nodeTex(node);
  if (result.type === "graph") return { left: "y", right: tex };
  return { left: tex, right: shown && shown !== tex ? shown : null };
}

/** The file in reading order: headings, prose notes, runs of math rows. */
export type LatexPart =
  | { type: "heading"; text: string }
  | { type: "note"; text: string }
  | { type: "rows"; rows: string[] };

/**
 * Splits a `.math` file into what both the LaTeX and the Markdown export
 * print. Each run of expressions becomes one `rows` part — aligned rows
 * like `\sqrt{2}\cdot\pi &= 4.4429` — and a line that does not parse is
 * kept in its run as a `%` comment row.
 */
export function latexParts(text: string, run: MathRun): LatexPart[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const parts: LatexPart[] = [];
  let rows: string[] = [];
  const flush = () => {
    if (rows.length) parts.push({ type: "rows", rows });
    rows = [];
  };
  lines.forEach((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) {
      flush();
      return;
    }
    if (trimmed.startsWith("#")) {
      flush();
      parts.push({ type: "heading", text: trimmed.replace(/^#+\s*/, "") });
      return;
    }
    const { code, comment } = splitComment(line);
    const note = comment.replace(/^(\/\/|#)\s*/, "").trim();
    const expr = sugar(code).trim();
    if (!expr) {
      // A comment on a line of its own reads as prose.
      flush();
      if (note) parts.push({ type: "note", text: note });
      return;
    }
    const row = lineTex(expr, run.lines[i] ?? { type: "none" });
    if (row === null) {
      rows.push(`% could not read: ${expr}`);
      return;
    }
    const aligned = alignedRow(row);
    rows.push(note ? `${aligned} && \\text{${escapeTex(note)}}` : aligned);
  });
  flush();
  return parts;
}

/** Rows joined for an aligned environment: `\\` after all but the last real row. */
function joinRows(rows: string[], indent: string) {
  const last = rows.findLastIndex((row) => !row.startsWith("%"));
  return rows
    .map((row, i) =>
      row.startsWith("%") || i >= last
        ? `${indent}${row}`
        : `${indent}${row} \\\\`,
    )
    .join("\n");
}

/** One run of rows as an `aligned` environment (KaTeX, Markdown, copy). */
export function alignedTex(rows: string[]) {
  return `\\begin{aligned}\n${joinRows(rows, "")}\n\\end{aligned}`;
}

/**
 * Just the math, for pasting into a LaTeX document or a math-aware app:
 * one `aligned` environment per run of expressions, with headings and notes
 * as `%` comments between them.
 */
export function toLatexEquations(text: string, run: MathRun = runMath(text)) {
  return `${latexParts(text, run)
    .map((part) =>
      part.type === "rows"
        ? alignedTex(part.rows)
        : `% ${part.type === "heading" ? "# " : ""}${part.text}`,
    )
    .join("\n\n")}\n`;
}

/**
 * One line as inline LaTeX (`\sqrt{2}\cdot\pi = 4.4429`), or null when the
 * line holds no expression or does not parse.
 */
export function lineLatex(line: string, result: LineResult): string | null {
  if (isBlockBreak(line)) return null;
  const expr = sugar(splitComment(line).code).trim();
  if (!expr) return null;
  const row = lineTex(expr, result);
  if (!row) return null;
  return row.right === null ? row.left : `${row.left} = ${row.right}`;
}

/** Backslash-escapes characters Markdown would read as formatting. */
function escapeMarkdown(text: string) {
  return text.replace(/[\\`*_[\]<>|]/g, "\\$&");
}

/**
 * The file as Markdown: `#` headings become `##` sections, comments become
 * paragraphs, and each run of expressions becomes a fenced ` ```math `
 * block holding an `aligned` environment with the answers. GitHub, GitLab,
 * Obsidian and other KaTeX/MathJax renderers typeset those blocks, and a
 * fenced block passes through Markdown editors untouched.
 */
export function toMarkdownMath(
  text: string,
  { title, run = runMath(text) }: { title?: string; run?: MathRun } = {},
): string {
  const out: string[] = [];
  if (title) out.push(`# ${escapeMarkdown(title)}`, "");
  for (const part of latexParts(text, run)) {
    if (part.type === "heading") {
      out.push(`## ${escapeMarkdown(part.text)}`, "");
    } else if (part.type === "note") {
      out.push(escapeMarkdown(part.text), "");
    } else {
      out.push("```math", alignedTex(part.rows), "```", "");
    }
  }
  return `${out.join("\n").trimEnd()}\n`;
}

/* ── Describing a line ────────────────────────────────────────────── */

const OPERATOR_NAMES: Record<string, string> = {
  add: "Sum",
  subtract: "Difference",
  multiply: "Product",
  divide: "Quotient",
  dotMultiply: "Product",
  dotDivide: "Quotient",
  pow: "Power",
  dotPow: "Power",
  mod: "Remainder",
  unaryMinus: "Negative",
  unaryPlus: "Number",
  factorial: "Factorial",
  to: "Conversion",
  equal: "Comparison",
  unequal: "Comparison",
  larger: "Comparison",
  largerEq: "Comparison",
  smaller: "Comparison",
  smallerEq: "Comparison",
  and: "Logic",
  or: "Logic",
  xor: "Logic",
  not: "Logic",
};

const FUNCTION_NAMES: Record<string, string> = {
  sqrt: "Square root",
  cbrt: "Cube root",
  nthRoot: "Root",
  abs: "Absolute value",
  round: "Rounding",
  floor: "Rounding",
  ceil: "Rounding",
  fix: "Rounding",
  log: "Logarithm",
  log10: "Logarithm",
  log2: "Logarithm",
  exp: "Exponential",
  sin: "Trigonometry",
  cos: "Trigonometry",
  tan: "Trigonometry",
  asin: "Trigonometry",
  acos: "Trigonometry",
  atan: "Trigonometry",
  min: "Minimum",
  max: "Maximum",
  sum: "Sum",
  mean: "Average",
  median: "Median",
  std: "Deviation",
  factorial: "Factorial",
  gcd: "Greatest divisor",
  lcm: "Least multiple",
  det: "Determinant",
  inv: "Inverse",
};

const NAMED_CONSTANTS = new Set(["pi", "e", "tau", "phi", "i", "Infinity"]);

/**
 * A word or two for what a line computes — `1 + 1` → "Sum",
 * `5 km to mile` → "Conversion", `sqrt(2)` → "Square root" — for labels
 * beside an answer. Null when the line does not parse.
 */
export function describeExpression(line: string): string | null {
  const code = sugar(splitComment(line).code).trim();
  if (!code) return null;
  if (/%/.test(code)) return "Percentage";
  let node: MathNode;
  try {
    node = parse(code);
  } catch {
    return null;
  }
  while (node.type === "ParenthesisNode") {
    node = (node as unknown as { content: MathNode }).content;
  }
  switch (node.type) {
    case "OperatorNode": {
      const fn = (node as unknown as { fn: string }).fn;
      return OPERATOR_NAMES[fn] ?? "Expression";
    }
    case "FunctionNode": {
      const name = (node as unknown as { fn: { name?: string } }).fn.name;
      if (!name) return "Function";
      return FUNCTION_NAMES[name] ?? `${name}()`;
    }
    case "ConstantNode":
      return "Number";
    case "SymbolNode":
      return NAMED_CONSTANTS.has((node as unknown as { name: string }).name)
        ? "Constant"
        : "Variable";
    case "AssignmentNode":
      return "Assignment";
    case "FunctionAssignmentNode":
      return "Function";
    case "ConditionalNode":
      return "Condition";
    case "ArrayNode":
      return "Matrix";
    case "RangeNode":
      return "Range";
    default:
      return "Expression";
  }
}
