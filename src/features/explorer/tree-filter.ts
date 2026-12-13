import { fuzzyMatch } from "@/lib/fuzzy";
import { kindOf } from "@/lib/file-types";
import type { FsNode } from "@/store/fs-slice";
import { getPath } from "@/store/selectors";

/**
 * What the explorer's name filter keeps on screen. Built by
 * {@link computeTreeFilter}, walked by `useVisibleRows`.
 */
export type TreeFilter = {
  /** Matched nodes → the indices of their name to highlight. */
  matches: Map<string, number[]>;
  /** Matches plus every ancestor folder of one: the rows to draw. */
  visible: Set<string>;
  /** Ancestors of a match: drawn open, whatever the saved expand state. */
  ancestors: Set<string>;
  /** Matched files (folders not counted). */
  fileCount: number;
  /** Every file in the workspace, for "3 of 40 files". */
  totalFiles: number;
};

/**
 * Filters the tree by name and / or file kind.
 *
 * - `query`: fuzzy match on the name — its letters in order (`rdm` →
 *   **R**oa**dm**ap.md). With a `/` in it, it matches the whole path
 *   instead, letters in runs or at word starts (`notes/plan`), still
 *   highlighting only the name.
 * - `kinds`: keep only files of these kinds (folders never match by kind —
 *   they show only as the way to a matched file).
 * - `tags`: keep only files carrying every one of these tag ids
 *   (`fileTags` from the meta slice); folders, again, only as the way.
 *
 * Null when there is nothing to filter by.
 */
export function computeTreeFilter(
  nodes: Record<string, FsNode>,
  query: string,
  kinds: readonly string[],
  tags: readonly string[] = [],
  fileTags: Readonly<Record<string, readonly string[]>> = {},
): TreeFilter | null {
  const q = query.trim();
  if (!q && kinds.length === 0 && tags.length === 0) return null;
  const byPath = q.includes("/");
  const kindSet = new Set(kinds);
  const matches = new Map<string, number[]>();
  let fileCount = 0;
  let totalFiles = 0;

  for (const node of Object.values(nodes)) {
    const isFile = node.type === "file";
    if (isFile) totalFiles++;
    if (kindSet.size && (!isFile || !kindSet.has(kindOf(node.name)))) continue;
    if (tags.length && (!isFile || !hasTags(fileTags[node.id], tags))) {
      continue;
    }
    let indices: number[] = [];
    if (q) {
      if (byPath) {
        const path = getPath(nodes, node.id).join("/");
        const hit = fuzzyMatch(q, path, { strict: true });
        if (!hit) continue;
        // Keep only the hits inside the name: that is all the row shows.
        const offset = path.length - node.name.length;
        indices = hit.indices.filter((i) => i >= offset).map((i) => i - offset);
      } else {
        const hit = fuzzyMatch(q, node.name);
        if (!hit) continue;
        indices = hit.indices;
      }
    }
    matches.set(node.id, indices);
    if (isFile) fileCount++;
  }

  const visible = new Set<string>(matches.keys());
  const ancestors = new Set<string>();
  for (const id of matches.keys()) {
    let parentId = nodes[id]?.parentId;
    while (parentId && !ancestors.has(parentId)) {
      ancestors.add(parentId);
      visible.add(parentId);
      parentId = nodes[parentId]?.parentId ?? null;
    }
  }

  return { matches, visible, ancestors, fileCount, totalFiles };
}

/** Whether `own` holds every id in `wanted`. */
export function hasTags(
  own: readonly string[] | undefined,
  wanted: readonly string[],
) {
  return !!own && wanted.every((t) => own.includes(t));
}
