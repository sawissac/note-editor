import {
  type EncodedSourceMap,
  originalPositionFor,
  TraceMap,
} from "@jridgewell/trace-mapping";

/**
 * Helpers for running a `.tsp` playground (see TspPane / tsp-worker): turn
 * the compiler's output into a runnable module and map positions in it back
 * to the TypeScript source.
 */

/** Where bare imports (`import { z } from "zod"`) are fetched from. */
export const CDN = "https://esm.sh/";

/**
 * Bare module specifiers → CDN URLs: `"zod"` → `"https://esm.sh/zod"`.
 * Relative paths, URLs and `node:` built-ins are left alone (the last two
 * fail at run time with the browser's own message).
 */
export function rewriteImports(js: string) {
  return js.replace(
    /(\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(["'])([^"'\n]+)\2/g,
    (whole, lead: string, quote: string, spec: string) =>
      /^(?:\.{0,2}\/|[a-z][a-z0-9+.-]*:)/i.test(spec)
        ? whole
        : `${lead}${quote}${CDN}${spec}${quote}`,
  );
}

/**
 * Replaces the compiler's `//# sourceMappingURL=…` (a file that does not
 * exist) with the map inline, carrying the TypeScript source, so the
 * browser's devtools debug the playground as TypeScript.
 */
export function inlineSourceMap(
  js: string,
  map: string | null,
  source: string,
  name: string,
) {
  const body = js.replace(/\n?\/\/# sourceMappingURL=.*\s*$/, "\n");
  if (!map) return body;
  const parsed = JSON.parse(map) as EncodedSourceMap;
  const inline = JSON.stringify({
    ...parsed,
    sources: [name],
    sourcesContent: [source],
  });
  const base64 = btoa(
    Array.from(new TextEncoder().encode(inline), (b) =>
      String.fromCharCode(b),
    ).join(""),
  );
  return `${body}//# sourceMappingURL=data:application/json;base64,${base64}\n`;
}

/** 1-based line and column. */
export type SourcePosition = { line: number; column: number };

/** Emitted-JS position → TypeScript position, or null when unmapped. */
export type PositionMapper = (at: SourcePosition) => SourcePosition | null;

export function positionMapper(map: string | null): PositionMapper {
  if (!map) return () => null;
  const trace = new TraceMap(map);
  return ({ line, column }) => {
    // trace-mapping columns are 0-based; ours are 1-based.
    const hit = originalPositionFor(trace, { line, column: column - 1 });
    if (hit.line !== null) return { line: hit.line, column: hit.column + 1 };
    // Before the first mapped token on the line: try its start.
    const start = originalPositionFor(trace, { line, column: 0 });
    return start.line === null ? null : { line: start.line, column: 1 };
  };
}

/** 1-based line / column → character offset in `text`. */
export function offsetAt(text: string, { line, column }: SourcePosition) {
  let offset = 0;
  for (let l = 1; l < line; l++) {
    const next = text.indexOf("\n", offset);
    if (next === -1) return text.length;
    offset = next + 1;
  }
  return Math.min(offset + column - 1, text.length);
}
