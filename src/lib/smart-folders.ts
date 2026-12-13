/**
 * Smart folders: virtual views of the workspace defined by a rule
 * (`SmartRule` in `@/store/meta-slice`) rather than by where files live.
 * A few views are built in; the user's own are kept in `meta.smartFolders`.
 *
 * Evaluation is synchronous over the tree, the tags and (when a rule needs
 * links or sizes) the workspace scan from `@/lib/workspace-index`.
 */
import { KIND_LABEL, kindOf } from "@/lib/file-types";
import type { WorkspaceScan } from "@/lib/workspace-index";
import type { FsNode } from "@/store/fs-slice";
import {
  EMPTY_RULE,
  type SmartFolder,
  type SmartRule,
  type Tag,
} from "@/store/meta-slice";
import { getAncestorIds, getPath } from "@/store/selectors";

const DAY = 24 * 60 * 60 * 1000;

/** Built-in smart folders; their ids start with `builtin:`. */
export const BUILTIN_SMART_FOLDERS: SmartFolder[] = [
  {
    id: "builtin:recent",
    name: "Recently edited",
    rule: { ...EMPTY_RULE, editedWithinDays: 7 },
  },
  {
    id: "builtin:new",
    name: "Created this week",
    rule: { ...EMPTY_RULE, createdWithinDays: 7 },
  },
  {
    id: "builtin:unlinked",
    name: "Unlinked notes",
    rule: { ...EMPTY_RULE, kinds: ["markdown"], links: "orphan" },
  },
  {
    id: "builtin:pdf",
    name: "All PDFs",
    rule: { ...EMPTY_RULE, kinds: ["pdf"] },
  },
  {
    id: "builtin:images",
    name: "Images",
    rule: { ...EMPTY_RULE, kinds: ["image"] },
  },
  {
    id: "builtin:untagged",
    name: "Untagged files",
    rule: { ...EMPTY_RULE, untagged: true },
  },
  {
    id: "builtin:large",
    name: "Large files",
    rule: { ...EMPTY_RULE, minSize: 1024 * 1024 },
  },
];

export function isBuiltinSmartFolder(id: string) {
  return id.startsWith("builtin:");
}

/** Whether evaluating `rule` needs the workspace scan (links or sizes). */
export function ruleNeedsScan(rule: SmartRule) {
  return rule.links !== "any" || (rule.minSize ?? null) !== null;
}

export type SmartContext = {
  nodes: Record<string, FsNode>;
  fileTags: Record<string, string[]>;
  /** Needed for link and size rules; those match nothing without it. */
  scan: WorkspaceScan | null;
  now?: number;
};

/** Whether one file passes `rule`. */
export function matchesRule(node: FsNode, rule: SmartRule, ctx: SmartContext) {
  if (node.type !== "file") return false;
  const now = ctx.now ?? Date.now();
  if (rule.kinds.length && !rule.kinds.includes(kindOf(node.name)))
    return false;
  const tags = ctx.fileTags[node.id] ?? [];
  if (rule.untagged && tags.length) return false;
  if (rule.tags.length && !rule.tags.every((t) => tags.includes(t)))
    return false;
  if (
    rule.editedWithinDays != null &&
    node.updatedAt < now - rule.editedWithinDays * DAY
  )
    return false;
  if (
    rule.createdWithinDays != null &&
    node.createdAt < now - rule.createdWithinDays * DAY
  )
    return false;
  const q = rule.nameContains.trim().toLowerCase();
  if (q && !node.name.toLowerCase().includes(q)) return false;
  if (
    rule.folderId &&
    !getAncestorIds(ctx.nodes, node.id).includes(rule.folderId)
  )
    return false;
  if (rule.links !== "any") {
    if (!ctx.scan) return false;
    const linked = (ctx.scan.incoming.get(node.id)?.length ?? 0) > 0;
    if (rule.links === "orphan" ? linked : !linked) return false;
  }
  if (rule.minSize != null) {
    const size = ctx.scan?.files.get(node.id)?.size;
    if (size === undefined || size < rule.minSize) return false;
  }
  return true;
}

/** Files that pass `rule`, most recently edited first. */
export function evaluateRule(rule: SmartRule, ctx: SmartContext): string[] {
  return Object.values(ctx.nodes)
    .filter((n) => matchesRule(n, rule, ctx))
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((n) => n.id);
}

/** One line saying what a rule keeps: "Markdown · tagged Work · edited ≤ 7 days". */
export function describeRule(
  rule: SmartRule,
  nodes: Record<string, FsNode>,
  tags: Record<string, Tag>,
) {
  const parts: string[] = [];
  if (rule.kinds.length)
    parts.push(
      rule.kinds
        .map((k) => KIND_LABEL[k as keyof typeof KIND_LABEL] ?? k)
        .join(", "),
    );
  if (rule.untagged) parts.push("no tags");
  if (rule.tags.length)
    parts.push(
      `tagged ${rule.tags.map((t) => tags[t]?.name ?? "?").join(" + ")}`,
    );
  if (rule.editedWithinDays != null)
    parts.push(`edited in the last ${rule.editedWithinDays} days`);
  if (rule.createdWithinDays != null)
    parts.push(`created in the last ${rule.createdWithinDays} days`);
  if (rule.nameContains.trim())
    parts.push(`name has “${rule.nameContains.trim()}”`);
  if (rule.folderId)
    parts.push(`in ${getPath(nodes, rule.folderId).join(" / ") || "?"}`);
  if (rule.links === "orphan") parts.push("nothing links here");
  if (rule.links === "linked") parts.push("linked from somewhere");
  if (rule.minSize != null)
    parts.push(`at least ${Math.round(rule.minSize / 1024)} KB`);
  return parts.length ? parts.join(" · ") : "Every file";
}
