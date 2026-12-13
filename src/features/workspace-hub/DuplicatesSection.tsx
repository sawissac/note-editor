import "@/styles/hub-health.css";

import { format } from "date-fns";
import { AnimatePresence } from "motion/react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { levenshtein } from "@/lib/link-repair";
import { formatBytes } from "@/lib/workspace-index";
import { deleteNodes } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import type { FsNode } from "@/store/fs-slice";
import {
  HealthRow,
  HealthSection,
  plural,
} from "@/features/workspace-hub/health-parts";
import { useWorkspaceScan } from "@/features/workspace-hub/use-workspace-scan";
import {
  MotionItem,
  MotionList,
  Pulse,
  Rise,
} from "@/features/workspace-hub/hub-motion";

type DupeGroup = {
  key: string;
  type: "same" | "similar";
  title: string;
  ids: string[];
};

/** Names compared above this many files skip the typo pass (n²). */
const MAX_FUZZY = 3000;

/**
 * A file's name boiled down for "similar name": lowercase, extension
 * dropped, " (2)", "copy", "- copy 3" and trailing digits / punctuation
 * removed. `Report (1).docx`, `report copy.docx`, `Report_2.docx` → `report`.
 */
function normalizeName(name: string) {
  const dot = name.lastIndexOf(".");
  let base = (dot > 0 ? name.slice(0, dot) : name).toLowerCase();
  for (let i = 0; i < 3; i++) {
    base = base
      .replace(/\s*\(\d+\)\s*$/, "")
      .replace(/[\s_-]*copy(\s*\d+)?\s*$/, "")
      .replace(/[\s_.-]*\d+\s*$/, "")
      .replace(/[\s_.-]+$/, "");
  }
  return base.trim() || name.toLowerCase();
}

/** Identical-content groups, then similar-name groups of the rest. */
function findDuplicates(
  nodes: Record<string, FsNode>,
  files: Map<string, { size: number; hash: string | null }>,
): DupeGroup[] {
  const byHash = new Map<string, string[]>();
  for (const [id, f] of files) {
    if (!nodes[id] || !f.hash || f.size === 0) continue;
    const key = `${f.size}:${f.hash}`;
    const list = byHash.get(key);
    if (list) list.push(id);
    else byHash.set(key, [id]);
  }
  const groups: DupeGroup[] = [];
  const inSame = new Set<string>();
  for (const [key, ids] of byHash) {
    if (ids.length < 2) continue;
    for (const id of ids) inSame.add(id);
    groups.push({
      key: `same:${key}`,
      type: "same",
      title: `Same content · ${formatBytes(files.get(ids[0])!.size)}`,
      ids,
    });
  }

  // Similar names: same normalized base, then a typo pass over the rest.
  const rest = [...files.keys()].filter((id) => nodes[id] && !inSame.has(id));
  const byBase = new Map<string, string[]>();
  for (const id of rest) {
    const base = normalizeName(nodes[id].name);
    const list = byBase.get(base);
    if (list) list.push(id);
    else byBase.set(base, [id]);
  }
  const bases = [...byBase.keys()];
  if (bases.length <= MAX_FUZZY) {
    // Union-find over bases within two edits (both long enough).
    const parent = new Map(bases.map((b) => [b, b]));
    const find = (b: string): string => {
      const p = parent.get(b)!;
      if (p === b) return b;
      const root = find(p);
      parent.set(b, root);
      return root;
    };
    for (let i = 0; i < bases.length; i++) {
      const a = bases[i];
      if (a.length < 6) continue;
      for (let j = i + 1; j < bases.length; j++) {
        const b = bases[j];
        if (b.length < 6 || Math.abs(a.length - b.length) > 2) continue;
        if (levenshtein(a, b) <= 2) parent.set(find(a), find(b));
      }
    }
    const merged = new Map<string, string[]>();
    for (const base of bases) {
      const root = find(base);
      merged.set(root, [...(merged.get(root) ?? []), ...byBase.get(base)!]);
    }
    byBase.clear();
    for (const [k, v] of merged) byBase.set(k, v);
  }
  for (const [base, ids] of byBase) {
    if (ids.length < 2) continue;
    groups.push({
      key: `similar:${base}`,
      type: "similar",
      title: `Similar names · “${base}”`,
      ids,
    });
  }
  for (const g of groups) {
    g.ids.sort((a, b) => nodes[a].updatedAt - nodes[b].updatedAt);
  }
  return groups.sort(
    (a, b) =>
      (a.type === b.type ? 0 : a.type === "same" ? -1 : 1) ||
      b.ids.length - a.ids.length,
  );
}

/**
 * Duplicate finder: files with identical content (same size and SHA-256),
 * and files whose names look like copies of each other (`Plan (1).md`,
 * `plan copy.md`, a typo or two apart). Each group lists its files oldest
 * first with folder, size and last edit; the group's buttons keep the
 * newest or the oldest and move the others to the Trash (undoable from
 * the toast or the Trash).
 *
 * Test ids: `duplicates-section`, `duplicates-empty-message`,
 * `duplicates-filter-<all|same|similar>-button`,
 * `duplicates-group-<n>`, `duplicates-keep-newest-<n>-button`,
 * `duplicates-keep-oldest-<n>-button`, rows `duplicates-file-<id>-row`.
 *
 * CSS: BEM block `duplicates` (`src/styles/hub-health.css`).
 */
export function DuplicatesSection() {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const scan = useWorkspaceScan();
  const [filter, setFilter] = React.useState<"all" | "same" | "similar">("all");

  const groups = React.useMemo(
    () => (scan ? findDuplicates(nodes, scan.files) : []),
    [scan, nodes],
  );
  const shown = groups.filter((g) => filter === "all" || g.type === filter);
  const same = groups.filter((g) => g.type === "same").length;

  const keep = (group: DupeGroup, which: "newest" | "oldest") => {
    const ids = group.ids.filter((id) => nodes[id]);
    const kept = which === "newest" ? ids.at(-1) : ids[0];
    dispatch(deleteNodes(ids.filter((id) => id !== kept)));
  };

  return (
    <HealthSection
      testId="duplicates-section"
      title="Duplicates"
      lead="Files with the very same content, and files whose names look like copies. Keep one and send the rest to the Trash — you can undo from there."
      actions={(["all", "same", "similar"] as const).map((f) => (
        <Button
          key={f}
          size="xs"
          variant={filter === f ? "secondary" : "ghost"}
          aria-pressed={filter === f}
          data-testid={`duplicates-filter-${f}-button`}
          onClick={() => setFilter(f)}
        >
          {f === "all"
            ? `All (${groups.length})`
            : f === "same"
              ? `Same content (${same})`
              : `Similar names (${groups.length - same})`}
        </Button>
      ))}
    >
      {!scan ? (
        <Pulse
          rows={5}
          label="Comparing files…"
          testId="duplicates-loading-message"
        />
      ) : shown.length === 0 ? (
        <Rise>
          <p
            className="health-section__note"
            data-testid="duplicates-empty-message"
          >
            No duplicates found.
          </p>
        </Rise>
      ) : (
        <MotionList as="div" key={filter} className="duplicates__list">
          {shown.map((group, i) => (
            <MotionItem
              as="div"
              key={group.key}
              index={i}
              className="duplicates__group"
              testId={`duplicates-group-${i}`}
            >
              <div className="duplicates__group-head">
                <span className="duplicates__badge">
                  {group.type === "same" ? "identical" : "similar"}
                </span>
                <span className="duplicates__group-title">{group.title}</span>
                <span className="health-row__meta">
                  {plural(group.ids.length, "file")}
                </span>
                <Button
                  size="xs"
                  variant="outline"
                  data-testid={`duplicates-keep-newest-${i}-button`}
                  onClick={() => keep(group, "newest")}
                >
                  Keep newest
                </Button>
                <Button
                  size="xs"
                  variant="outline"
                  data-testid={`duplicates-keep-oldest-${i}-button`}
                  onClick={() => keep(group, "oldest")}
                >
                  Keep oldest
                </Button>
              </div>
              <AnimatePresence initial={false}>
                {group.ids.map((id) =>
                  nodes[id] ? (
                    <HealthRow
                      key={id}
                      id={id}
                      testId={`duplicates-file-${id}-row`}
                      meta={`${formatBytes(scan.files.get(id)?.size ?? 0)} · ${format(nodes[id].updatedAt, "d MMM yyyy, HH:mm")}`}
                    />
                  ) : null,
                )}
              </AnimatePresence>
            </MotionItem>
          ))}
        </MotionList>
      )}
    </HealthSection>
  );
}
