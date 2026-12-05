import Papa from "papaparse";

import { randomIndex } from "@/lib/random-index";

/**
 * `.random` files: plain CSV text. Every cell — across commas and lines — is
 * one entry in the draw, so `1,2,3,4,5,6,7` and `1,2,3,4` + `5,6,7` hold the
 * same seven values. Quoted cells keep their commas (`"Paris, FR"`). Blank
 * cells are skipped; duplicates stay (a repeated value is drawn more often).
 */
export function parseRandomValues(text: string): string[] {
  if (!text.trim()) return [];
  const { data } = Papa.parse<string[]>(text, { skipEmptyLines: "greedy" });
  return data.flatMap((row) =>
    row.map((cell) => cell.trim()).filter((cell) => cell.length > 0),
  );
}

/**
 * `count` distinct positions out of `total` (no position twice), in draw
 * order — a partial Fisher–Yates shuffle.
 */
export function drawIndices(total: number, count: number): number[] {
  const n = Math.max(0, Math.min(count, total));
  const pool = Array.from({ length: total }, (_, i) => i);
  for (let i = 0; i < n; i++) {
    const j = i + randomIndex(total - i);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, n);
}

/** Starter for a new `.random` file. */
export const RANDOM_STARTER = `Ada,Grace,Linus,Margaret
Alan,Katherine,Dennis,Barbara
`;
