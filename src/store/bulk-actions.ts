/**
 * Actions on several explorer rows at once: export as one `.zip`, rename
 * by a rule. Moving, tagging and deleting several rows go through the
 * existing `moveNodes`, `metaActions.tagAssigned` and `deleteNodes`.
 */
import { downloadPayload } from "@/lib/file-types";
import { downloadFile, storage } from "@/lib/storage";
import type { AppThunk } from "@/store";
import { topLevelIds, validateName } from "@/store/actions";
import { type FsNode, fsActions } from "@/store/fs-slice";
import { getPath } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";

type Nodes = Record<string, FsNode>;

/** Every file under `rootIds` (folders walked), with its path in the zip. */
function zipEntries(nodes: Nodes, rootIds: string[]) {
  const out: { id: string; path: string[] }[] = [];
  const walk = (node: FsNode, prefix: string[]) => {
    const here = [...prefix, node.name];
    if (node.type === "file") {
      out.push({ id: node.id, path: here });
      return;
    }
    for (const child of Object.values(nodes)) {
      if (child.parentId === node.id) walk(child, here);
    }
  };
  for (const id of rootIds) if (nodes[id]) walk(nodes[id], []);
  return out;
}

/** "notes.zip" for one folder, else "bento-files-<n>.zip". */
function zipName(nodes: Nodes, rootIds: string[]) {
  const only = rootIds.length === 1 ? nodes[rootIds[0]] : undefined;
  if (only?.type === "folder") return `${only.name}.zip`;
  return `bento-files-${rootIds.length}.zip`;
}

/**
 * Downloads the rows `ids` (files, and folders with everything inside) as
 * one `.zip`, folders kept as folders. `.img` files are named after the
 * image they hold (`photo.img` → `photo.png`). Resolves to the file count;
 * a failure lands in the explorer notice.
 */
export function exportNodesZip(ids: string[]): AppThunk<Promise<number>> {
  return async (dispatch, getState) => {
    const { nodes } = getState().fs;
    const roots = topLevelIds(nodes, ids);
    const entries = zipEntries(nodes, roots);
    try {
      const { zip, strToU8 } = await import("fflate");
      const tree: Record<string, Uint8Array> = {};
      const used = new Set<string>();
      for (const entry of entries) {
        const target = await downloadPayload(
          entry.path.at(-1)!,
          await storage.getContent(entry.id),
        );
        const content = target.content;
        let path = [...entry.path.slice(0, -1), target.name].join("/");
        // Two `.img` files can map to one name: keep both.
        for (let i = 1; used.has(path.toLowerCase()); i++) {
          const dot = target.name.lastIndexOf(".");
          const base = dot > 0 ? target.name.slice(0, dot) : target.name;
          const ext = dot > 0 ? target.name.slice(dot) : "";
          path = [...entry.path.slice(0, -1), `${base} (${i})${ext}`].join("/");
        }
        used.add(path.toLowerCase());
        tree[path] =
          typeof content === "string"
            ? strToU8(content)
            : new Uint8Array(content);
      }
      // Empty folders still show up in the archive.
      for (const id of roots) {
        const node = nodes[id];
        if (node?.type === "folder" && !entries.length) {
          tree[`${node.name}/`] = new Uint8Array();
        }
      }
      const bytes = await new Promise<Uint8Array>((resolve, reject) =>
        zip(tree, { level: 6 }, (error, data) =>
          error ? reject(error) : resolve(data),
        ),
      );
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      downloadFile(zipName(nodes, roots), copy.buffer, "application/zip");
      dispatch(uiActions.explorerFlashSet(`Exported ${entries.length} files`));
      return entries.length;
    } catch (error) {
      console.error(error);
      dispatch(
        uiActions.explorerNoticeSet(
          "Zip export failed — see the console for details.",
        ),
      );
      return 0;
    }
  };
}

/** How the bulk rename dialog builds each new name. */
export type RenameRule =
  | {
      mode: "replace";
      find: string;
      replace: string;
      regex: boolean;
      matchCase: boolean;
    }
  | { mode: "affix"; prefix: string; suffix: string }
  | { mode: "pattern"; pattern: string; start: number };

export type RenamePlanRow = {
  id: string;
  from: string;
  to: string;
  /** Why this row will not be renamed; null = it will. */
  problem: string | null;
};

function splitExt(name: string, type: FsNode["type"]) {
  const dot = name.lastIndexOf(".");
  if (type === "folder" || dot <= 0) return { base: name, ext: "" };
  return { base: name.slice(0, dot), ext: name.slice(dot) };
}

/** `{n:3}` → "007"; `{n}` → "7". */
function fillPattern(
  pattern: string,
  vars: { name: string; ext: string; n: number; date: string },
) {
  return pattern.replace(
    /\{(name|ext|date|n)(?::(\d+))?\}/g,
    (_, key: string, pad?: string) => {
      if (key === "n") return String(vars.n).padStart(Number(pad ?? 0), "0");
      if (key === "ext") return vars.ext.replace(/^\./, "");
      if (key === "date") return vars.date;
      return vars.name;
    },
  );
}

/**
 * What applying `rule` to `ids` (in that order) would do: each row's new
 * name and, when it can't be renamed, why. `keepExt` applies the rule to
 * the name without its extension only. A bad regex throws its message.
 */
export function planRenames(
  nodes: Nodes,
  ids: string[],
  rule: RenameRule,
  keepExt: boolean,
): RenamePlanRow[] {
  const date = new Date().toISOString().slice(0, 10);
  const pattern =
    rule.mode === "replace" && rule.find
      ? new RegExp(
          rule.regex
            ? rule.find
            : rule.find.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
          rule.matchCase ? "g" : "gi",
        )
      : null;
  const rows: RenamePlanRow[] = ids
    .filter((id) => nodes[id])
    .map((id, i) => {
      const node = nodes[id];
      const { base, ext } = keepExt
        ? splitExt(node.name, node.type)
        : { base: node.name, ext: "" };
      let next = base;
      if (rule.mode === "replace") {
        next = pattern ? base.replace(pattern, rule.replace) : base;
      } else if (rule.mode === "affix") {
        next = `${rule.prefix}${base}${rule.suffix}`;
      } else {
        next = fillPattern(rule.pattern, {
          name: base,
          ext: splitExt(node.name, node.type).ext,
          n: rule.start + i,
          date,
        });
      }
      return { id, from: node.name, to: `${next.trim()}${ext}`, problem: null };
    });

  // Names taken inside the batch, per folder (case-insensitive).
  const claimed = new Map<string, number>();
  const key = (id: string, name: string) =>
    `${nodes[id].parentId ?? ""}/${name.toLowerCase()}`;
  for (const row of rows) {
    if (row.to === row.from) continue;
    const k = key(row.id, row.to);
    claimed.set(k, (claimed.get(k) ?? 0) + 1);
  }
  const renamedAway = new Set(
    rows.filter((r) => r.to !== r.from).map((r) => r.id),
  );
  // Siblings renamed away free their names for the others.
  const others: Nodes = Object.fromEntries(
    Object.entries(nodes).filter(([id]) => !renamedAway.has(id)),
  );
  for (const row of rows) {
    const node = nodes[row.id];
    if (row.to === row.from) {
      row.problem = "Unchanged";
      continue;
    }
    if ((claimed.get(key(row.id, row.to)) ?? 0) > 1) {
      row.problem = "Same new name as another row";
      continue;
    }
    others[node.id] = node;
    row.problem = validateName(
      others,
      node.parentId,
      row.to,
      node.type,
      node.id,
    );
    delete others[node.id];
  }
  return rows;
}

/**
 * Applies the valid rows of a rename plan, one rename per row. Rows that
 * swap names hold a duplicate for a moment, which the tree tolerates; the
 * link sync sees each row's own old → new path, so links stay right.
 * Returns how many renamed.
 */
export function applyRenames(rows: RenamePlanRow[]): AppThunk<number> {
  return (dispatch) => {
    const ok = rows.filter((r) => r.problem === null);
    for (const row of ok) {
      dispatch(fsActions.nodeRenamed({ id: row.id, name: row.to }));
    }
    if (ok.length) {
      dispatch(
        uiActions.explorerFlashSet(
          `Renamed ${ok.length} item${ok.length === 1 ? "" : "s"}`,
        ),
      );
    }
    return ok.length;
  };
}

/** Rows of `ids` in tree (path) order, for numbering. */
export function inTreeOrder(nodes: Nodes, ids: string[]) {
  return [...ids]
    .filter((id) => nodes[id])
    .sort((a, b) =>
      getPath(nodes, a)
        .join("/")
        .localeCompare(getPath(nodes, b).join("/"), undefined, {
          numeric: true,
        }),
    );
}
