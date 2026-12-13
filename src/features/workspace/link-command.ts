import { KIND_LABEL, kindOf } from "@/lib/file-types";
import { fuzzyMatch } from "@/lib/fuzzy";
import {
  canBeSource,
  canGenerate,
  linkFormat,
  serializeLink,
  targetFormatsOf,
} from "@/lib/link-doc";
import type { AppThunk } from "@/store";
import {
  addFileWithContent,
  normalizeName,
  openFile,
  validateName,
} from "@/store/actions";
import type { FsNode } from "@/store/fs-slice";

/**
 * The `:link` command of quick open — makes a `.link` file in one line:
 *
 *     :link test.json with test.yml,test.env
 *
 * The source is any file a `.link` can generate from; each target is an
 * existing file it can write, or a new name, created next to the source.
 * The `.link` file (`test.link`) lands next to the source and opens; the
 * background link sync then fills the targets.
 */

export type Entry = { node: FsNode; path: string };

export type LinkCommand = {
  /** What is typed before ` with `. */
  sourceText: string;
  /** Targets already closed by a `,`. */
  targetTexts: string[];
  /** The segment being typed — source or last target. */
  partial: string;
  stage: "source" | "target";
};

/** `link a.json with b.yml,c.env` → its parts; null when it is not `link …`. */
export function parseLinkCommand(term: string): LinkCommand | null {
  const match = /^link(?:\s+([\s\S]*))?$/i.exec(term);
  if (!match) return null;
  const rest = match[1] ?? "";
  // `with` is a separate word, so names like `with-data.json` stay whole.
  const sep = /\s+with(?:\s+|$)/i.exec(rest);
  if (!sep) {
    const sourceText = rest.trim();
    return {
      sourceText,
      targetTexts: [],
      partial: sourceText,
      stage: "source",
    };
  }
  const segments = rest
    .slice(sep.index + sep[0].length)
    .split(",")
    .map((s) => s.trim());
  const partial = segments.pop() ?? "";
  return {
    sourceText: rest.slice(0, sep.index).trim(),
    targetTexts: segments.filter(Boolean),
    partial,
    stage: "target",
  };
}

/** The query text for a command, as completions write it back. */
export function linkQuery(source: string, targets?: string[]) {
  if (targets === undefined) return `:link ${source}`;
  return `:link ${source} with ${targets.join(",")}`;
}

/**
 * The file `text` names: an exact path first, else a name — when several
 * files share it, the one in `preferParent`.
 */
export function findFile(
  entries: Entry[],
  text: string,
  preferParent?: string | null,
): FsNode | null {
  const wanted = text.replace(/^\/+/, "").trim().toLowerCase();
  if (!wanted) return null;
  const files = entries.filter((e) => e.node.type === "file");
  const byPath = files.find((e) => e.path.toLowerCase() === wanted);
  if (byPath) return byPath.node;
  const byName = files.filter((e) => e.node.name.toLowerCase() === wanted);
  if (byName.length === 1) return byName[0]!.node;
  return byName.find((e) => e.node.parentId === preferParent)?.node ?? null;
}

/** Shortest text that finds `entry`: its name when unique, else its path. */
export function tokenOf(entries: Entry[], entry: Entry) {
  const lower = entry.node.name.toLowerCase();
  const twins = entries.filter(
    (e) => e.node.type === "file" && e.node.name.toLowerCase() === lower,
  );
  return twins.length > 1 ? entry.path : entry.node.name;
}

/** The extensions a source writes, e.g. `.json .yaml .yml .toml .env`. */
export function targetExtensions(source: FsNode) {
  return targetFormatsOf(linkFormat(source.name))
    .map((f) => `.${f}`)
    .join(" ");
}

/** A target as `createLinkFile` takes it: an existing file or a new name. */
export type LinkPick = { id: string } | { name: string };

export type TargetPick =
  | { kind: "existing"; text: string; node: FsNode }
  | { kind: "new"; text: string; name: string }
  | { kind: "error"; text: string; message: string };

/** What one typed target means for `source`. */
export function resolveTarget(
  nodes: Record<string, FsNode>,
  entries: Entry[],
  source: FsNode,
  text: string,
): TargetPick {
  const existing = findFile(entries, text, source.parentId);
  if (existing) {
    if (existing.id === source.id)
      return {
        kind: "error",
        text,
        message: "A file can't be its own target.",
      };
    if (!canGenerate(source.name, existing.name))
      return {
        kind: "error",
        text,
        message: `${source.name} can't write ${existing.name} — use ${targetExtensions(source)}.`,
      };
    return { kind: "existing", text, node: existing };
  }
  if (text.includes("/"))
    return {
      kind: "error",
      text,
      message: "No such file. New targets go next to the source — type a name.",
    };
  const name = normalizeName(text, "file");
  if (!canGenerate(source.name, name))
    return {
      kind: "error",
      text,
      message: `${source.name} can't write ${name} — use ${targetExtensions(source)}.`,
    };
  const error = validateName(nodes, source.parentId, name, "file");
  if (error) return { kind: "error", text, message: error };
  return { kind: "new", text, name };
}

export type LinkPlan = {
  source: FsNode | null;
  sourceError: string | null;
  /** Every typed target, the segment being typed included. */
  targets: TargetPick[];
};

export function planLink(
  nodes: Record<string, FsNode>,
  entries: Entry[],
  cmd: LinkCommand,
): LinkPlan {
  const source = findFile(entries, cmd.sourceText);
  let sourceError: string | null = null;
  if (!cmd.sourceText) sourceError = "Pick a source file.";
  else if (!source) sourceError = `No file named ${cmd.sourceText}.`;
  else if (!canBeSource(source.name))
    sourceError = `${source.name} can't be a link source.`;
  if (!source || sourceError) return { source: null, sourceError, targets: [] };

  const texts =
    cmd.stage === "target"
      ? [...cmd.targetTexts, cmd.partial].filter(Boolean)
      : [];
  const seen = new Set<string>();
  const targets: TargetPick[] = [];
  for (const text of texts) {
    const pick = resolveTarget(nodes, entries, source, text);
    const key =
      pick.kind === "existing"
        ? pick.node.id
        : pick.kind === "new"
          ? pick.name.toLowerCase()
          : null;
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    targets.push(pick);
  }
  return { source, sourceError: null, targets };
}

export type Suggestion =
  | { kind: "existing"; entry: Entry; token: string; idx?: number[] }
  | { kind: "new"; name: string; label: string };

const MAX_SUGGESTIONS = 30;

/** Ranks files by name, then by path. */
type RankedEntry = { entry: Entry; score: number; idx?: number[] };

function rank(entries: Entry[], term: string): RankedEntry[] {
  return entries
    .flatMap((entry): RankedEntry[] => {
      const byName = fuzzyMatch(term, entry.node.name);
      if (byName)
        return [{ entry, score: byName.score + 500, idx: byName.indices }];
      const byPath = fuzzyMatch(term, entry.path);
      return byPath ? [{ entry, score: byPath.score, idx: undefined }] : [];
    })
    .sort(
      (a, b) =>
        b.score - a.score || b.entry.node.updatedAt - a.entry.node.updatedAt,
    )
    .slice(0, MAX_SUGGESTIONS);
}

/** Files that can be a source, matching what is typed. */
export function sourceSuggestions(entries: Entry[], partial: string) {
  const sources = entries.filter(
    (e) => e.node.type === "file" && canBeSource(e.node.name),
  );
  return rank(sources, partial).map(({ entry, idx }): Suggestion => ({
    kind: "existing",
    entry,
    token: tokenOf(entries, entry),
    idx,
  }));
}

/**
 * Targets `source` can write that are not picked yet: existing files of an
 * accepted type, then new names next to the source — the typed stem (or the
 * source's own) with each accepted extension.
 */
export function targetSuggestions(
  nodes: Record<string, FsNode>,
  entries: Entry[],
  source: FsNode,
  plan: LinkPlan,
  partial: string,
): Suggestion[] {
  const picked = new Set(
    plan.targets.flatMap((t) =>
      t.kind === "existing"
        ? [t.node.id]
        : t.kind === "new"
          ? [t.name.toLowerCase()]
          : [],
    ),
  );
  // The segment being typed is still open: keep its own match listed.
  const current = partial
    ? resolveTarget(nodes, entries, source, partial)
    : null;
  if (current?.kind === "existing") picked.delete(current.node.id);
  if (current?.kind === "new") picked.delete(current.name.toLowerCase());

  const candidates = entries.filter(
    (e) =>
      e.node.type === "file" &&
      e.node.id !== source.id &&
      !picked.has(e.node.id) &&
      canGenerate(source.name, e.node.name),
  );
  const existing = rank(candidates, partial).map(
    ({ entry, idx }): Suggestion => ({
      kind: "existing",
      entry,
      token: tokenOf(entries, entry),
      idx,
    }),
  );

  if (partial.includes("/")) return existing;
  // `te` → `test.yml` (the source's stem) before `te.yml` (a stem of its own).
  const dot = partial.lastIndexOf(".");
  const sourceStem = source.name.replace(/\.[^.]*$/, "") || "config";
  const stems = [
    ...new Set([sourceStem, dot > 0 ? partial.slice(0, dot) : partial]),
  ].filter(Boolean);
  const lowerPartial = partial.toLowerCase();
  const fresh = stems.flatMap((stem) =>
    targetFormatsOf(linkFormat(source.name)).flatMap((format): Suggestion[] => {
      const name = `${stem}.${format}`;
      const lower = name.toLowerCase();
      if (picked.has(lower) || !lower.startsWith(lowerPartial)) return [];
      if (validateName(nodes, source.parentId, name, "file")) return [];
      return [{ kind: "new", name, label: KIND_LABEL[kindOf(name)] }];
    }),
  );
  return [...existing, ...fresh];
}

/**
 * Creates the new targets next to the source (empty — the link sync fills
 * them), then `<source name>.link` beside it, and opens the `.link` file.
 */
export function createLinkFile(
  sourceId: string,
  picks: LinkPick[],
): AppThunk<Promise<FsNode | null>> {
  return async (dispatch, getState) => {
    const source = getState().fs.nodes[sourceId];
    if (!source) return null;
    const targets: string[] = [];
    for (const pick of picks) {
      if ("id" in pick) {
        targets.push(pick.id);
        continue;
      }
      const node = await dispatch(
        addFileWithContent(pick.name, source.parentId, "", { open: false }),
      );
      targets.push(node.id);
    }
    const base = source.name.replace(/\.[^.]*$/, "") || "link";
    const link = await dispatch(
      addFileWithContent(
        `${base}.link`,
        source.parentId,
        serializeLink({ source: source.id, targets }),
        { open: false },
      ),
    );
    dispatch(openFile(link.id));
    return link;
  };
}
