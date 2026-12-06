/**
 * Links between files in Markdown notes.
 *
 * A note links to another file with an ordinary Markdown link whose target
 * is the file's workspace path from the root: `[Plan](/notes/Q3%20plan.md)`.
 * Ordinary links survive every Markdown tool (and the rich editor's round
 * trip); the leading `/` tells them apart from web links. Each path segment
 * is URI-encoded, so spaces and brackets never break the link.
 */
import { kindOf } from "@/lib/file-types";
import { storage } from "@/lib/storage";
import type { FsNode } from "@/store/fs-slice";
import { getPath } from "@/store/selectors";

type Nodes = Record<string, FsNode>;

/** `/notes/Q3%20plan.md` for a file at `notes / Q3 plan.md`. */
export function hrefOf(nodes: Nodes, id: string) {
  return `/${getPath(nodes, id).map(encodeURIComponent).join("/")}`;
}

/** Whether `href` looks like a workspace link (not a web or anchor link). */
export function isWorkspaceHref(href: string | null | undefined) {
  return !!href && href.startsWith("/") && !href.startsWith("//");
}

/** The path segments a workspace href names, decoded; null if malformed. */
function segmentsOf(href: string) {
  try {
    const path = href.split(/[?#]/, 1)[0];
    return path
      .slice(1)
      .split("/")
      .filter(Boolean)
      .map((part) => decodeURIComponent(part));
  } catch {
    return null;
  }
}

/** The node a workspace href points at, or undefined. */
export function resolveHref(nodes: Nodes, href: string): FsNode | undefined {
  if (!isWorkspaceHref(href)) return undefined;
  const parts = segmentsOf(href);
  if (!parts?.length) return undefined;
  let parentId: string | null = null;
  let found: FsNode | undefined;
  for (const part of parts) {
    found = Object.values(nodes).find(
      (n) => n.parentId === parentId && n.name === part,
    );
    if (!found) return undefined;
    parentId = found.id;
  }
  return found;
}

/** `](href)` links in a Markdown text: each href with where it starts. */
const LINK_RE = /\]\((\/[^)\s]*)\)/g;

/** Every workspace href a Markdown text links to. */
export function linksIn(text: string) {
  return [...text.matchAll(LINK_RE)].map((m) => m[1]);
}

/**
 * Re-points links after files moved: `moves` maps each old href (decoded
 * path, `notes/a.md`) to its new one. Returns the text, or null when no
 * link changed.
 */
export function rewriteLinks(text: string, moves: ReadonlyMap<string, string>) {
  let changed = false;
  const next = text.replace(LINK_RE, (whole, href: string) => {
    const parts = segmentsOf(href);
    if (!parts) return whole;
    const target = moves.get(parts.join("/"));
    if (target === undefined) return whole;
    changed = true;
    const suffix = href.slice(href.split(/[?#]/, 1)[0].length);
    return `](${target}${suffix})`;
  });
  return changed ? next : null;
}

export type Backlink = { id: string; count: number };

/**
 * Markdown files that link to `targetId`, with how many times each does.
 * Reads every note; a few hundred notes take a few milliseconds.
 */
export async function findBacklinks(
  nodes: Nodes,
  targetId: string,
): Promise<Backlink[]> {
  const target = nodes[targetId];
  if (!target) return [];
  const notes = Object.values(nodes).filter(
    (n) =>
      n.type === "file" && n.id !== targetId && kindOf(n.name) === "markdown",
  );
  const out: Backlink[] = [];
  await Promise.all(
    notes.map(async (note) => {
      const text = await storage.getContent(note.id).catch(() => null);
      if (typeof text !== "string" || !text.includes("](/")) return;
      const count = linksIn(text).filter(
        (href) => resolveHref(nodes, href)?.id === targetId,
      ).length;
      if (count) out.push({ id: note.id, count });
    }),
  );
  return out.sort((a, b) =>
    getPath(nodes, a.id)
      .join("/")
      .localeCompare(getPath(nodes, b.id).join("/")),
  );
}
