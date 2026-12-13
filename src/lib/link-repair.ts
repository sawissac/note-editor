/**
 * Repairing references that point nowhere — a Markdown link to a path that
 * is gone, or a planner attachment whose file id and last known path both
 * miss (see `@/lib/workspace-index`). Used by the Workspace hub's
 * "Broken links" section, and by anything else that needs to re-point
 * references after files arrive from elsewhere (an imported folder, a
 * backup added as a folder).
 *
 * - {@link suggestTargets} ranks the files a broken reference most likely
 *   meant: same name first, then those sharing more trailing folders with
 *   the old path, then near-identical names.
 * - {@link repairRefs} rewrites the source files: Markdown links in place
 *   (`?query#hash` kept), attachments inside the JSON document. Open
 *   editors are flushed first and reload after; each repaired file keeps a
 *   version-history checkpoint, so the repair can be undone from there.
 */
import { saveOpenEditors } from "@/features/editors/pane-context";
import { recordSnapshot } from "@/lib/file-history";
import { isVersioned } from "@/lib/file-types";
import { hrefOf } from "@/lib/note-links";
import { storage } from "@/lib/storage";
import type { RawRef } from "@/lib/workspace-index";
import type { AppThunk } from "@/store";
import { type FsNode, fsActions } from "@/store/fs-slice";
import { getPath } from "@/store/selectors";
import type { TrashEntry } from "@/store/trash-slice";
import { uiActions } from "@/store/ui-slice";

type Nodes = Record<string, FsNode>;

/** One repair: in `sourceId`, point `ref` at `targetId` instead. */
export type RefFix = { sourceId: string; ref: RawRef; targetId: string };

export type RepairCandidate = {
  id: string;
  /** Slash-joined path, for display. */
  path: string;
  /** Higher is likelier. */
  score: number;
};

/** The path a reference names, decoded segments; null when malformed. */
export function refSegments(ref: RawRef): string[] | null {
  if (ref.via === "attachment") return ref.path.split("/").filter(Boolean);
  try {
    return ref.href
      .split(/[?#]/, 1)[0]
      .slice(1)
      .split("/")
      .filter(Boolean)
      .map((part) => decodeURIComponent(part));
  } catch {
    return null;
  }
}

/** The reference as a readable path: `notes/Q3 plan.md`. */
export function refLabel(ref: RawRef) {
  const parts = refSegments(ref);
  if (parts) return parts.join("/");
  return ref.via === "markdown" ? ref.href : ref.path;
}

/** Edit distance (insert / delete / substitute), for "similar name". */
export function levenshtein(a: string, b: string) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(
        prev[j] + 1,
        cur[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    prev = cur;
  }
  return prev[b.length];
}

const stem = (name: string) => {
  const dot = name.lastIndexOf(".");
  return (dot > 0 ? name.slice(0, dot) : name).toLowerCase();
};

/**
 * Files the broken `ref` (written in `sourceId`) most likely meant, best
 * first. Same name (any case) wins; a name that differs only by its
 * extension or by a typo or two comes after. Ties go to the file sharing
 * more trailing folders with the old path.
 */
export function suggestTargets(
  nodes: Nodes,
  ref: RawRef,
  sourceId?: string,
  limit = 6,
): RepairCandidate[] {
  const parts = refSegments(ref);
  const wanted = parts?.at(-1);
  if (!wanted) return [];
  const lower = wanted.toLowerCase();
  const wantedStem = stem(wanted);
  const folders = parts!.slice(0, -1).map((p) => p.toLowerCase());
  const out: RepairCandidate[] = [];
  for (const node of Object.values(nodes)) {
    if (node.type !== "file" || node.id === sourceId) continue;
    const name = node.name.toLowerCase();
    let score: number;
    if (name === lower) score = node.name === wanted ? 100 : 95;
    else if (stem(node.name) === wantedStem) score = 70;
    else {
      const d = levenshtein(name, lower);
      if (lower.length < 5 || d > 2) continue;
      score = 50 - d * 10;
    }
    const path = getPath(nodes, node.id);
    const theirFolders = path.slice(0, -1).map((p) => p.toLowerCase());
    let shared = 0;
    while (
      shared < folders.length &&
      shared < theirFolders.length &&
      folders[folders.length - 1 - shared] ===
        theirFolders[theirFolders.length - 1 - shared]
    ) {
      shared++;
    }
    score += shared * 4;
    out.push({ id: node.id, path: path.join("/"), score });
  }
  return out
    .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path))
    .slice(0, limit);
}

/**
 * The trash entry holding what `ref` pointed at (by attachment id, or by
 * the path the trashed root had), if any.
 */
export function trashedTarget(
  entries: readonly TrashEntry[],
  ref: RawRef,
): TrashEntry | undefined {
  const label = refLabel(ref);
  return entries.find((entry) => {
    if (
      ref.via === "attachment" &&
      entry.nodes.some((n) => n.id === ref.fileId)
    )
      return true;
    // Paths of the roots are stored as `a / b.md`; descendants hang below.
    return entry.paths.some((p) => {
      const root = p.split(" / ").join("/");
      return label === root || label.startsWith(`${root}/`);
    });
  });
}

/**
 * `text` (the source file) with `fixes` applied; null when nothing changed.
 * `fixes` must all belong to this source.
 */
export function applyFixes(
  text: string,
  fixes: readonly RefFix[],
  nodes: Nodes,
): string | null {
  let next = text;
  const attachments = fixes.filter((f) => f.ref.via === "attachment");
  for (const fix of fixes) {
    if (fix.ref.via !== "markdown" || !nodes[fix.targetId]) continue;
    const href = fix.ref.href;
    const suffix = href.slice(href.split(/[?#]/, 1)[0].length);
    next = next
      .split(`](${href})`)
      .join(`](${hrefOf(nodes, fix.targetId)}${suffix})`);
  }
  if (attachments.length) {
    let doc: unknown;
    try {
      doc = JSON.parse(next);
    } catch {
      doc = undefined;
    }
    if (doc !== undefined) {
      let changed = false;
      const walk = (v: unknown) => {
        if (Array.isArray(v)) {
          for (const item of v) walk(item);
          return;
        }
        if (!v || typeof v !== "object") return;
        const o = v as Record<string, unknown>;
        for (const fix of attachments) {
          if (fix.ref.via !== "attachment" || !nodes[fix.targetId]) continue;
          if (o.fileId === fix.ref.fileId && o.path === fix.ref.path) {
            o.fileId = fix.targetId;
            o.path = getPath(nodes, fix.targetId).join("/");
            changed = true;
          }
        }
        for (const child of Object.values(o)) {
          if (child && typeof child === "object") walk(child);
        }
      };
      walk(doc);
      if (changed) next = `${JSON.stringify(doc, null, 2)}\n`;
    }
  }
  return next === text ? null : next;
}

/**
 * Applies `fixes` to their source files. Resolves to how many files were
 * rewritten. A source that is gone or not text is skipped.
 */
export function repairRefs(fixes: RefFix[]): AppThunk<Promise<number>> {
  return async (dispatch, getState) => {
    const bySource = new Map<string, RefFix[]>();
    for (const fix of fixes) {
      const list = bySource.get(fix.sourceId);
      if (list) list.push(fix);
      else bySource.set(fix.sourceId, [fix]);
    }
    if (!bySource.size) return 0;
    await saveOpenEditors([...bySource.keys()]);
    const nodes = getState().fs.nodes;
    const changed: string[] = [];
    for (const [sourceId, list] of bySource) {
      const node = nodes[sourceId];
      if (!node) continue;
      const text = await storage.getContent(sourceId).catch(() => null);
      if (typeof text !== "string") continue;
      const next = applyFixes(text, list, nodes);
      if (next === null) continue;
      const versioned = isVersioned(node.name);
      if (versioned) {
        await recordSnapshot(sourceId, text, { checkpoint: true }).catch(
          () => undefined,
        );
      }
      await storage.setContent(sourceId, next);
      if (versioned) {
        await recordSnapshot(sourceId, next, { checkpoint: true }).catch(
          () => undefined,
        );
      }
      changed.push(sourceId);
    }
    for (const id of changed) dispatch(fsActions.nodeTouched(id));
    if (changed.length) dispatch(uiActions.contentReplaced(changed));
    return changed.length;
  };
}
