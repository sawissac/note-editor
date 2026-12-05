import {
  type FileTargetPlan,
  planFileTarget,
  splitFileTarget,
} from "@/features/workspace/command-target";
import { randomIndex } from "@/lib/random-index";
import type { AppThunk } from "@/store";
import { addFileWithContent } from "@/store/actions";
import type { FsNode } from "@/store/fs-slice";

/**
 * The `:random` command of quick open — a picker in the search box:
 *
 *     :random pizza, sushi, tacos       → picks one; Enter copies it
 *     :random pizza sushi tacos         → same (no commas: spaces split)
 *     :random 1-100   /  :random 6      → a whole number in the range (1–6)
 *     :random a, b, c > lunch.random    → Enter creates lunch.random
 *
 * Draws use the platform CSPRNG, like `.random` files.
 */

export type RandomSpec =
  | { kind: "list"; values: string[] }
  | { kind: "range"; min: number; max: number }
  | { kind: "error"; message: string };

export type RandomCommand = {
  /** What is typed before any `> file`. */
  text: string;
  target: string | null;
  /** null until something is typed. */
  spec: RandomSpec | null;
};

/** Widest range a draw covers (`randomIndex` takes up to 2³²). */
const MAX_SPAN = 0x1_0000_0000;

const RANGE = /^(-?\d+)\s*(?:-|–|—|to|\.\.)\s*(-?\d+)$/i;

/** What `text` asks to draw from. */
export function randomSpecOf(text: string): RandomSpec | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const range = RANGE.exec(trimmed);
  // A lone whole number is a die: `6` → 1–6.
  const die = /^\d+$/.test(trimmed) ? Number(trimmed) : null;
  if (range || (die !== null && die >= 2)) {
    const a = range ? Number(range[1]) : 1;
    const b = range ? Number(range[2]) : die!;
    const min = Math.min(a, b);
    const max = Math.max(a, b);
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max)) {
      return { kind: "error", message: "Those numbers are too large." };
    }
    if (max - min + 1 > MAX_SPAN) {
      return { kind: "error", message: "That range is too wide to draw from." };
    }
    if (min === max) {
      return { kind: "error", message: "A range needs two different ends." };
    }
    return { kind: "range", min, max };
  }
  const values = (
    /[,\n]/.test(trimmed) ? trimmed.split(/[,\n]/) : trimmed.split(/\s+/)
  )
    .map((v) => v.trim())
    .filter(Boolean);
  if (values.length < 2) {
    return {
      kind: "error",
      message: "Add at least two choices, separated by commas.",
    };
  }
  return { kind: "list", values };
}

/** `random a, b > x` → its parts; null when it is not `random …`. */
export function parseRandomCommand(term: string): RandomCommand | null {
  const match = /^random(?:\s+([\s\S]*))?$/i.exec(term);
  if (!match) return null;
  const { body, target } = splitFileTarget(match[1] ?? "");
  return { text: body, target, spec: randomSpecOf(body) };
}

/** The query text for a command, as completions write it back. */
export function randomQuery(text: string, target?: string) {
  return target === undefined
    ? `:random ${text}`
    : `:random ${text} > ${target}`;
}

/** One draw from `spec`. */
export function drawRandom(
  spec: Exclude<RandomSpec, { kind: "error" }>,
): string {
  if (spec.kind === "range") {
    return String(spec.min + randomIndex(spec.max - spec.min + 1));
  }
  return spec.values[randomIndex(spec.values.length)];
}

/** "3 choices", "1 – 100". */
export function describeSpec(spec: Exclude<RandomSpec, { kind: "error" }>) {
  return spec.kind === "range"
    ? `${spec.min} – ${spec.max}`
    : `${spec.values.length} choices`;
}

/** The `.random` file `target` would create in `parentId`, or why it can't. */
export function planRandomTarget(
  nodes: Record<string, FsNode>,
  parentId: string | null,
  target: string,
): FileTargetPlan {
  return planFileTarget(nodes, parentId, target, "random");
}

/** One CSV cell: quoted when it holds a quote or comma. */
function csvCell(value: string) {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** Creates `name` in `parentId` holding `values` as one CSV line, and opens it. */
export function createRandomFile(
  parentId: string | null,
  name: string,
  values: string[],
): AppThunk<Promise<FsNode>> {
  return (dispatch) =>
    dispatch(
      addFileWithContent(name, parentId, `${values.map(csvCell).join(",")}\n`),
    );
}
