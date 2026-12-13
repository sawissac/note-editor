/**
 * Related-file suggestions for the file in front of the user: scores every
 * other file in the workspace from what the workspace scan
 * (`@/lib/workspace-index`) and the tree already know — links either way,
 * shared tags, the same folder, similar names, shared words and edits close
 * in time. Pure: no storage reads of its own.
 */
import { baseNameLength, kindOf } from "@/lib/file-types";
import type { WorkspaceScan } from "@/lib/workspace-index";
import type { FsNode } from "@/store/fs-slice";
import type { Tag } from "@/store/meta-slice";

export type RelatedFile = {
  id: string;
  score: number;
  /** Why it is related, strongest first: "Links here", "Tag: Work", … */
  reasons: string[];
};

const SECRET_KINDS = new Set(["env", "apikeys"]);
const HOUR = 60 * 60 * 1000;
/** Suggestions returned at most. */
export const RELATED_LIMIT = 8;

/** Lower-cased name tokens of 3+ characters, extension left out. */
function nameTokens(name: string) {
  const base = name.slice(0, baseNameLength(name)).toLowerCase();
  return new Set(
    base
      .split(/[^\p{L}\p{N}]+/u)
      .filter((t) => t.length >= 3 && !/^\d+$/.test(t)),
  );
}

/**
 * The files most related to `fileId`, best first (at most
 * {@link RELATED_LIMIT}). Secret files and the file itself are skipped;
 * a file must score above zero to be suggested.
 */
export function relatedFiles(
  fileId: string,
  nodes: Record<string, FsNode>,
  scan: WorkspaceScan,
  meta: { tags: Record<string, Tag>; fileTags: Record<string, string[]> },
): RelatedFile[] {
  const self = nodes[fileId];
  if (!self) return [];
  const facts = scan.files.get(fileId);
  const outgoing = new Set(
    (facts?.refs ?? [])
      .map((r) => r.targetId)
      .filter((id): id is string => !!id),
  );
  const incoming = new Set(scan.incoming.get(fileId) ?? []);
  const myTags = new Set(meta.fileTags[fileId] ?? []);
  const myTokens = nameTokens(self.name);
  const myWords = new Set(facts?.keywords ?? []);

  const out: RelatedFile[] = [];
  for (const node of Object.values(nodes)) {
    if (node.type !== "file" || node.id === fileId) continue;
    if (SECRET_KINDS.has(kindOf(node.name))) continue;
    let score = 0;
    const reasons: string[] = [];
    if (incoming.has(node.id)) {
      score += 5;
      reasons.push("Links here");
    }
    if (outgoing.has(node.id)) {
      score += 5;
      reasons.push("Linked from this file");
    }
    for (const tagId of meta.fileTags[node.id] ?? []) {
      if (!myTags.has(tagId) || !meta.tags[tagId]) continue;
      score += 3;
      reasons.push(`Tag: ${meta.tags[tagId].name}`);
    }
    if (node.parentId === self.parentId) {
      score += 1;
      reasons.push("Same folder");
    }
    const shared = [...nameTokens(node.name)].filter((t) => myTokens.has(t));
    if (shared.length) {
      score += 2 * shared.length;
      reasons.push("Similar name");
    }
    const words = (scan.files.get(node.id)?.keywords ?? []).filter((w) =>
      myWords.has(w),
    );
    if (words.length) {
      score += Math.min(3, words.length * 0.5);
      reasons.push(`Shares words: ${words.slice(0, 3).join(", ")}`);
    }
    if (Math.abs(node.updatedAt - self.updatedAt) <= HOUR) {
      score += 0.5;
      reasons.push("Edited around the same time");
    }
    // Same folder or an edit-time coincidence alone is too weak to suggest.
    if (score > 1.5) out.push({ id: node.id, score, reasons });
  }
  return out
    .sort(
      (a, b) =>
        b.score - a.score || nodes[b.id].updatedAt - nodes[a.id].updatedAt,
    )
    .slice(0, RELATED_LIMIT);
}
