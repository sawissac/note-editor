import * as React from "react";

import { BINARY_KINDS, kindOf } from "@/lib/file-types";
import { storage } from "@/lib/storage";
import type { AppThunk } from "@/store";
import { openFile } from "@/store/actions";
import type { FsNode } from "@/store/fs-slice";
import { uiActions } from "@/store/ui-slice";

export type ContentHit = {
  id: string;
  fileId: string;
  /** 1-based line number of the match. */
  line: number;
  /** The line, trimmed around the match. */
  text: string;
  /** Match range inside `text`. */
  start: number;
  end: number;
  /**
   * 0-based index of this match among every case-insensitive occurrence
   * of the query in the file, in reading order — where the dual search
   * bar lands after a jump (`uiActions.findSeeded`).
   */
  occurrence: number;
};

/** Non-overlapping occurrences of `needle` in `hay` (both lowercased). */
function countIn(hay: string, needle: string) {
  let n = 0;
  for (
    let i = hay.indexOf(needle);
    i >= 0;
    i = hay.indexOf(needle, i + needle.length)
  )
    n++;
  return n;
}

/** Secrets are never read into the palette — their values stay hidden. */
const SKIPPED_KINDS = new Set(["env", "apikeys"]);
const MAX_HITS = 200;
const MAX_PER_FILE = 5;
const SNIPPET = 90;

function searchable(node: FsNode) {
  if (node.type !== "file") return false;
  const kind = kindOf(node.name);
  return !BINARY_KINDS.has(kind) && !SKIPPED_KINDS.has(kind);
}

function snippet(line: string, index: number, length: number) {
  const lead = Math.max(0, index - 30);
  const raw = line.slice(lead, lead + SNIPPET);
  const trimmed = raw.trimStart();
  const cut = raw.length - trimmed.length;
  const prefix = lead > 0 ? "…" : "";
  return {
    text:
      prefix + trimmed.trimEnd() + (lead + SNIPPET < line.length ? "…" : ""),
    start: prefix.length + index - lead - cut,
    end: prefix.length + index - lead - cut + length,
  };
}

/** Files read from storage at a time while searching. */
const BATCH = 24;
/** Scanning longer than this hands the thread back to the browser. */
const SLICE_MS = 8;

/**
 * Case-insensitive full-text search over the given files, in order. Files
 * are read in batches; `isCancelled` is checked after each wait, and a
 * cancelled search returns the hits found so far. A file that cannot be read
 * is skipped. `needle` must already be trimmed and lowercased.
 */
export async function searchFiles(
  files: FsNode[],
  needle: string,
  isCancelled: () => boolean,
): Promise<ContentHit[]> {
  const found: ContentHit[] = [];
  let sliceStart = performance.now();
  for (let start = 0; start < files.length; start += BATCH) {
    if (found.length >= MAX_HITS) break;
    const batch = files.slice(start, start + BATCH);
    const texts = await Promise.all(
      batch.map((file) => storage.getSearchText(file.id).catch(() => null)),
    );
    if (isCancelled()) return found;
    for (let k = 0; k < batch.length; k++) {
      if (found.length >= MAX_HITS) break;
      const text = texts[k];
      if (!text || !text.lower.includes(needle)) continue;
      const file = batch[k];
      const lines = text.text.split(/\r?\n/);
      let perFile = 0;
      let before = 0;
      for (let i = 0; i < lines.length && perFile < MAX_PER_FILE; i++) {
        const lower = lines[i].toLowerCase();
        const index = lower.indexOf(needle);
        if (index < 0) continue;
        perFile++;
        found.push({
          id: `${file.id}:${i}`,
          fileId: file.id,
          line: i + 1,
          occurrence: before,
          ...snippet(lines[i], index, needle.length),
        });
        before += countIn(lower, needle);
      }
    }
    if (performance.now() - sliceStart > SLICE_MS) {
      await new Promise((resolve) => setTimeout(resolve));
      if (isCancelled()) return found;
      sliceStart = performance.now();
    }
  }
  return found;
}

/**
 * Case-insensitive full-text search over every text file in the workspace.
 * Runs after a short pause in typing; stale searches are dropped.
 */
export function useContentSearch(
  nodes: Record<string, FsNode>,
  query: string,
  enabled: boolean,
) {
  const [hits, setHits] = React.useState<ContentHit[]>([]);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    const needle = query.trim().toLowerCase();
    if (!enabled || needle.length < 2) {
      setHits((prev) => (prev.length ? [] : prev));
      setBusy(false);
      return;
    }
    let cancelled = false;
    setBusy(true);
    const timer = setTimeout(async () => {
      const files = Object.values(nodes)
        .filter(searchable)
        .sort((a, b) => b.updatedAt - a.updatedAt);
      const found = await searchFiles(files, needle, () => cancelled);
      if (cancelled) return;
      setHits(found);
      setBusy(false);
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [nodes, query, enabled]);

  return { hits, busy };
}

/**
 * Opens a search hit's file and jumps to the match: the dual search bar
 * opens seeded with the query and lands on the hit's occurrence once the
 * file's pane is on screen.
 */
export function openContentHit(hit: ContentHit, query: string): AppThunk {
  return (dispatch) => {
    dispatch(openFile(hit.fileId));
    const text = query.trim();
    if (!text) return;
    dispatch(
      uiActions.findSeeded({
        fileId: hit.fileId,
        text,
        index: hit.occurrence,
      }),
    );
  };
}
