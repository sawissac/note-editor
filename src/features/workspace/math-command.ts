import * as React from "react";

import { extensionOf } from "@/lib/file-types";
import type { LineResult } from "@/lib/math-doc";
import type { AppThunk } from "@/store";
import { addFileWithContent, validateName } from "@/store/actions";
import type { FsNode } from "@/store/fs-slice";

/**
 * The `:math` command of quick open — a calculator in the search box:
 *
 *     :math 1 + 1               → shows 2; Enter copies it
 *     :math 1 + 1 > test.math   → Enter creates test.math holding `1 + 1`
 *
 * The expression is evaluated by the same engine as `.math` files
 * (`runMath`), loaded only once `:math` is typed so quick open stays light.
 */

export type MathCommand = {
  /** The expression, before any `> file`. */
  expr: string;
  /** What is typed after the last `>` when it names a file; else null. */
  target: string | null;
};

/**
 * Text after `>` that reads as a file name rather than the right-hand side
 * of a comparison: letters, digits, `-`, `_`, `.`, with at least one letter
 * and no spaces (`test`, `test.math`, `q3-budget`). `x > 0` stays a
 * comparison; `a > b` is read as "save to b.math".
 */
const FILE_LIKE = /^(?=[^\s]*[a-z])[\w\-.]+$/i;

/** `math 1 + 1 > test.math` → its parts; null when it is not `math …`. */
export function parseMathCommand(term: string): MathCommand | null {
  const match = /^math(?:\s+([\s\S]*))?$/i.exec(term);
  if (!match) return null;
  const rest = match[1] ?? "";
  const gt = rest.lastIndexOf(">");
  if (gt >= 0 && rest[gt + 1] !== "=") {
    const after = rest.slice(gt + 1).trim();
    if (after === "" || FILE_LIKE.test(after)) {
      return { expr: rest.slice(0, gt).trim(), target: after };
    }
  }
  return { expr: rest.trim(), target: null };
}

/** The query text for a command, as completions write it back. */
export function mathQuery(expr: string, target?: string) {
  return target === undefined ? `:math ${expr}` : `:math ${expr} > ${target}`;
}

export type MathTargetPlan =
  { ok: true; name: string } | { ok: false; name: string; message: string };

/** The `.math` file `target` would create in `parentId`, or why it can't. */
export function planMathTarget(
  nodes: Record<string, FsNode>,
  parentId: string | null,
  target: string,
): MathTargetPlan {
  const ext = extensionOf(target);
  const name = ext ? target : `${target}.math`;
  if (ext && ext !== "math")
    return { ok: false, name, message: `Use a .math name, not .${ext}.` };
  const error = validateName(nodes, parentId, name, "file");
  return error ? { ok: false, name, message: error } : { ok: true, name };
}

/** Creates `name` in `parentId` holding `expr` and opens it. */
export function createMathFile(
  parentId: string | null,
  name: string,
  expr: string,
): AppThunk<Promise<FsNode>> {
  return (dispatch) =>
    dispatch(addFileWithContent(name, parentId, expr ? `${expr}\n` : ""));
}

export type MathEval =
  | { state: "empty" }
  | { state: "loading" }
  | {
      state: "value";
      display: string;
      copy: string;
      /** What the line computes: "Sum", "Conversion", "Square root". */
      kind: string;
      /** The answer in words ("Two") or its unit / type ("mile"). */
      reading: string;
    }
  | { state: "graph"; kind: string }
  | { state: "error"; message: string; hint?: string };

type Engine = {
  runMath: (text: string) => { lines: LineResult[] };
  describeExpression: (line: string) => string | null;
};

const ONES = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const TENS = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
];
const SCALES = ["", "thousand", "million", "billion", "trillion"];

/** 0 ≤ n < 1000 in words. */
function hundredsInWords(n: number): string {
  const parts: string[] = [];
  if (n >= 100) {
    parts.push(`${ONES[Math.floor(n / 100)]} hundred`);
    n %= 100;
  }
  if (n >= 20) {
    parts.push(
      n % 10 ? `${TENS[Math.floor(n / 10)]}-${ONES[n % 10]}` : TENS[n / 10],
    );
  } else if (n > 0 || parts.length === 0) {
    parts.push(ONES[n]);
  }
  return parts.join(" ");
}

/**
 * A whole number in English words (`1234` → "One thousand two hundred
 * thirty-four"); null past the trillions, where words stop helping.
 */
export function integerInWords(n: number): string | null {
  if (!Number.isSafeInteger(n) || Math.abs(n) >= 1e15) return null;
  if (n === 0) return "Zero";
  const groups: string[] = [];
  let rest = Math.abs(n);
  for (let scale = 0; rest > 0; scale++) {
    const chunk = rest % 1000;
    if (chunk) {
      groups.unshift(
        SCALES[scale]
          ? `${hundredsInWords(chunk)} ${SCALES[scale]}`
          : hundredsInWords(chunk),
      );
    }
    rest = Math.floor(rest / 1000);
  }
  const words = `${n < 0 ? "minus " : ""}${groups.join(" ")}`;
  return words[0].toUpperCase() + words.slice(1);
}

/**
 * The answer read aloud, short enough for a label: words for a whole
 * number, "Two point five" for a short decimal, else the unit or the kind
 * of value.
 */
function readAnswer(copy: string): string {
  if (copy === "true") return "Yes";
  if (copy === "false") return "No";
  const n = copy.trim() === "" ? NaN : Number(copy);
  if (Number.isFinite(n)) {
    if (Number.isInteger(n)) return integerInWords(n) ?? "Number";
    // A short decimal reads digit by digit: "Two point five".
    const short = /^-?(\d+)\.(\d{1,3})$/.exec(String(n));
    const whole = short ? integerInWords(Number(short[1])) : null;
    if (short && whole) {
      const digits = [...short[2]].map((d) => ONES[Number(d)]).join(" ");
      const words = `${whole} point ${digits}`;
      return n < 0 ? `Minus ${words[0].toLowerCase()}${words.slice(1)}` : words;
    }
    return "Decimal";
  }
  const unit = /^-?[\d.e+-]+\s+(.+)$/i.exec(copy);
  if (unit) return unit[1];
  if (copy.startsWith("[")) return "Matrix";
  return "Result";
}

let engine: Engine | null = null;
let loading: Promise<Engine> | null = null;

function loadEngine() {
  loading ??= import("@/lib/math-doc").then((mod) => (engine = mod));
  return loading;
}

function evaluate(math: Engine, expr: string): MathEval {
  // One line only: a newline would start a second `.math` line.
  const line = expr.replace(/\n/g, " ");
  const result = math.runMath(line).lines[0];
  if (!result || result.type === "none") return { state: "empty" };
  const kind = math.describeExpression(line) ?? "Expression";
  if (result.type === "graph") return { state: "graph", kind };
  if (result.type === "error")
    return { state: "error", message: result.message, hint: result.hint };
  return {
    state: "value",
    display: result.answer.display,
    copy: result.answer.copy,
    kind,
    reading: readAnswer(result.answer.copy),
  };
}

/** `expr` evaluated as one `.math` line; loads math.js on first use. */
export function useMathEval(expr: string, enabled: boolean): MathEval {
  const [ready, setReady] = React.useState(engine !== null);
  React.useEffect(() => {
    if (!enabled || engine) return;
    let live = true;
    void loadEngine().then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, [enabled]);
  return React.useMemo((): MathEval => {
    if (!enabled || !expr.trim()) return { state: "empty" };
    if (!ready || !engine) return { state: "loading" };
    return evaluate(engine, expr);
  }, [enabled, expr, ready]);
}
