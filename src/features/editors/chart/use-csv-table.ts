import Papa from "papaparse";
import * as React from "react";

import type { CsvRow } from "@/lib/chart-render";
import { storage } from "@/lib/storage";

/** A workspace CSV read for charting: its header and rows. */
export type CsvTable = { columns: string[]; rows: CsvRow[] };

type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; id: string; table: CsvTable }
  | { status: "error"; message: string };

/** Rows read from one file; charts past this would not be legible anyway. */
const MAX_ROWS = 100_000;
/** Parsed files kept, so charts on one CSV parse it once. */
const CACHE_SIZE = 12;

const cache = new Map<string, Promise<CsvTable>>();

function parse(text: string): CsvTable {
  const { data, meta } = Papa.parse<CsvRow>(text, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });
  const columns = (meta.fields ?? []).filter((f) => f !== "");
  return { columns, rows: data.slice(0, MAX_ROWS) };
}

function load(id: string, version: number) {
  const key = `${id}@${version}`;
  let hit = cache.get(key);
  if (!hit) {
    hit = storage
      .getContent(id)
      .then((content) => parse(typeof content === "string" ? content : ""));
    cache.set(key, hit);
    hit.catch(() => cache.delete(key));
    // Older versions of this file, then the oldest entries, go first.
    for (const k of cache.keys()) {
      if (k !== key && k.startsWith(`${id}@`)) cache.delete(k);
    }
    while (cache.size > CACHE_SIZE) {
      cache.delete(cache.keys().next().value!);
    }
  }
  return hit;
}

/**
 * The parsed CSV `id`, re-read whenever `version` (the file's `updatedAt`)
 * moves — so a chart follows edits to its CSV. `id` null = nothing to read.
 */
export function useCsvTable(id: string | null, version: number) {
  const [state, setState] = React.useState<State>({ status: "idle" });
  React.useEffect(() => {
    if (!id) {
      setState({ status: "idle" });
      return;
    }
    let live = true;
    // Same file, newer version: keep the old chart up until the new one is in.
    setState((s) =>
      s.status === "ready" && s.id === id ? s : { status: "loading" },
    );
    load(id, version)
      .then((table) => live && setState({ status: "ready", id, table }))
      .catch(
        (error: unknown) =>
          live && setState({ status: "error", message: String(error) }),
      );
    return () => {
      live = false;
    };
  }, [id, version]);
  return state;
}
