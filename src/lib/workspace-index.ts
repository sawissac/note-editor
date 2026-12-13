/**
 * One scan of the workspace's stored contents, shared by every tool that
 * needs more than the tree: the link map, the broken-link checker, the
 * duplicate finder, diagnostics, related-file suggestions and smart
 * folders ("unlinked notes").
 *
 * Per file it keeps the size, a content hash, a few keywords and the raw
 * references it makes to other files:
 *
 * - Markdown links whose target is a workspace path (`](/notes/a.md)`, see
 *   `@/lib/note-links`) — in Markdown files;
 * - planner attachments (`{ "fileId": …, "path": … }`, see
 *   `@/lib/file-attachments`) — in any JSON document (kanban, calendar…).
 *
 * Raw facts are cached per file by `updatedAt`, so a re-scan reads only
 * files that changed. References are resolved against the tree on every
 * call ({@link scanWorkspace}), since a rename changes what a path means.
 *
 * Secret kinds (`.env`, API keys) are measured and hashed but never read
 * for links or keywords.
 */
import { BINARY_KINDS, kindOf } from "@/lib/file-types";
import { linksIn, resolveHref } from "@/lib/note-links";
import { type FileContent, storage } from "@/lib/storage";
import type { FsNode } from "@/store/fs-slice";
import { getPath } from "@/store/selectors";

type Nodes = Record<string, FsNode>;

/** A reference written in a file, before resolving. */
export type RawRef =
  | { via: "markdown"; href: string }
  | { via: "attachment"; fileId: string; path: string };

/** A reference after resolving against the tree. */
export type FileRef = RawRef & {
  /** The file (or folder) it points at; null = broken. */
  targetId: string | null;
};

export type FileFacts = {
  id: string;
  /** Characters (text) or bytes (binary); 0 when nothing is stored. */
  size: number;
  /** Nothing stored, or empty. */
  empty: boolean;
  binary: boolean;
  /** SHA-256 hex of the content; null when nothing is stored. */
  hash: string | null;
  /** Up to 24 frequent words (text files only), for "related" scoring. */
  keywords: string[];
  refs: FileRef[];
};

export type WorkspaceScan = {
  files: Map<string, FileFacts>;
  /** Target id → ids of files that reference it (each source once). */
  incoming: Map<string, string[]>;
  /** Every reference that resolves to nothing, with its source. */
  broken: { sourceId: string; ref: FileRef }[];
  /** Sum of `size` over every file. */
  totalSize: number;
};

type Raw = Omit<FileFacts, "refs"> & { raw: RawRef[] };

const SECRET_KINDS = new Set(["env", "apikeys"]);
const STOP = new Set(
  "about above after again also among another because been before being below between both could does doing down during each from further have having here into itself just more most must only other over same should some such than that their them then there these they this those through under until very were what when where which while will with would your yours true false null http https www".split(
    " ",
  ),
);

const cache = new Map<string, { stamp: number; facts: Raw }>();

function sizeOf(content: FileContent | null) {
  if (content == null) return 0;
  return typeof content === "string" ? content.length : content.byteLength;
}

async function sha256(content: FileContent) {
  const bytes =
    typeof content === "string" ? new TextEncoder().encode(content) : content;
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** Attachments anywhere in a JSON document. */
function attachmentsIn(text: string): RawRef[] {
  const t = text.trimStart();
  if (!t.startsWith("{") && !t.startsWith("[")) return [];
  if (!text.includes('"fileId"')) return [];
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch {
    return [];
  }
  const out: RawRef[] = [];
  const walk = (v: unknown) => {
    if (Array.isArray(v)) {
      for (const item of v) walk(item);
      return;
    }
    if (!v || typeof v !== "object") return;
    const o = v as Record<string, unknown>;
    if (typeof o.fileId === "string" && typeof o.path === "string") {
      out.push({ via: "attachment", fileId: o.fileId, path: o.path });
    }
    for (const child of Object.values(o)) {
      if (child && typeof child === "object") walk(child);
    }
  };
  walk(doc);
  return out;
}

function keywordsOf(text: string) {
  const counts = new Map<string, number>();
  const sample = text.length > 200_000 ? text.slice(0, 200_000) : text;
  for (const m of sample.toLowerCase().matchAll(/\p{L}[\p{L}\p{N}_-]{3,}/gu)) {
    const w = m[0];
    if (STOP.has(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, n]) => n > 1)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 24)
    .map(([w]) => w);
}

async function readFacts(node: FsNode): Promise<Raw> {
  const hit = cache.get(node.id);
  if (hit && hit.stamp === node.updatedAt) return hit.facts;
  const kind = kindOf(node.name);
  const content = await storage.getContent(node.id).catch(() => null);
  const size = sizeOf(content);
  const binary = BINARY_KINDS.has(kind) || content instanceof ArrayBuffer;
  const raw: RawRef[] = [];
  let keywords: string[] = [];
  if (typeof content === "string" && !SECRET_KINDS.has(kind)) {
    if (kind === "markdown" && content.includes("](/")) {
      for (const href of linksIn(content)) raw.push({ via: "markdown", href });
    }
    raw.push(...attachmentsIn(content));
    keywords = keywordsOf(content);
  }
  const facts: Raw = {
    id: node.id,
    size,
    empty: size === 0,
    binary,
    hash: content == null ? null : await sha256(content),
    keywords,
    raw,
  };
  cache.set(node.id, { stamp: node.updatedAt, facts });
  return facts;
}

/** Path → node, for resolving attachments whose id is gone. */
function pathIndex(nodes: Nodes) {
  const map = new Map<string, string>();
  for (const node of Object.values(nodes)) {
    map.set(getPath(nodes, node.id).join("/"), node.id);
  }
  return map;
}

/** Resolves one raw reference against the tree. */
export function resolveRef(
  nodes: Nodes,
  ref: RawRef,
  paths?: Map<string, string>,
): string | null {
  if (ref.via === "markdown") return resolveHref(nodes, ref.href)?.id ?? null;
  if (nodes[ref.fileId]) return ref.fileId;
  return (paths ?? pathIndex(nodes)).get(ref.path) ?? null;
}

/**
 * Scans every file (only changed ones are re-read) and resolves their
 * references. A few hundred files take a few tens of milliseconds once
 * cached.
 */
export async function scanWorkspace(nodes: Nodes): Promise<WorkspaceScan> {
  const fileNodes = Object.values(nodes).filter((n) => n.type === "file");
  const raws = await Promise.all(fileNodes.map(readFacts));
  const paths = pathIndex(nodes);
  const files = new Map<string, FileFacts>();
  const incoming = new Map<string, string[]>();
  const broken: WorkspaceScan["broken"] = [];
  let totalSize = 0;
  for (const raw of raws) {
    totalSize += raw.size;
    const refs: FileRef[] = raw.raw.map((r) => ({
      ...r,
      targetId: resolveRef(nodes, r, paths),
    }));
    const seen = new Set<string>();
    for (const ref of refs) {
      if (ref.targetId === null) {
        broken.push({ sourceId: raw.id, ref });
        continue;
      }
      if (ref.targetId === raw.id || seen.has(ref.targetId)) continue;
      seen.add(ref.targetId);
      const list = incoming.get(ref.targetId);
      if (list) list.push(raw.id);
      else incoming.set(ref.targetId, [raw.id]);
    }
    const { raw: _raw, ...rest } = raw;
    void _raw;
    files.set(raw.id, { ...rest, refs });
  }
  // Drop cache entries of files that are gone.
  for (const id of cache.keys()) if (!nodes[id]) cache.delete(id);
  return { files, incoming, broken, totalSize };
}

/** Human size: "12 KB", "3.4 MB" (characters count as bytes). */
export function formatBytes(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(size < 10240 ? 1 : 0)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}
