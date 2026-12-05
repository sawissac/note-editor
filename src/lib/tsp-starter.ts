/** Starter for a new `.tsp` TypeScript playground — runnable as-is. */
export const TSP_STARTER = `// TypeScript playground. Run with Cmd/Ctrl+Enter.
// Types are checked as you type; hover anything to see its type.
// Code runs in a fresh Web Worker: console output appears below.
// Bare imports load from esm.sh, e.g. import { z } from "zod";

type Shape =
  | { kind: "circle"; radius: number }
  | { kind: "rect"; width: number; height: number };

function area(shape: Shape): number {
  switch (shape.kind) {
    case "circle":
      return Math.PI * shape.radius ** 2;
    case "rect":
      return shape.width * shape.height;
  }
}

const shapes: Shape[] = [
  { kind: "circle", radius: 2 },
  { kind: "rect", width: 3, height: 4 },
];

console.table(shapes.map((s) => ({ kind: s.kind, area: area(s).toFixed(2) })));

function groupBy<T, K extends PropertyKey>(items: T[], key: (item: T) => K) {
  return items.reduce(
    (acc, item) => {
      (acc[key(item)] ??= []).push(item);
      return acc;
    },
    {} as Record<K, T[]>,
  );
}

console.log(groupBy(["apple", "avocado", "banana"], (w) => w[0]));

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
await wait(200);
console.info("Top-level await works.");
`;
