/**
 * Works out how this device and the cloud differ. Three sides are compared:
 * the files here, the files in the cloud, and what both agreed on last time
 * (the base). Only the base tells "deleted here" from "new in the cloud".
 *
 * Pure: no network, no storage, no store.
 */
import type { FsNode } from "@/store/fs-slice";

/** A file or folder as the cloud keeps it. */
export type CloudNode = {
  id: string;
  name: string;
  type: "file" | "folder";
  parentId: string | null;
  order: number | null;
  createdAt: number;
  updatedAt: number;
  /** SHA-256 of the content; null for folders and never-saved files. */
  hash: string | null;
  encoding: "text" | "bytes" | null;
};

/** What both sides last agreed on for one row; a missing half = unknown. */
export type BaseEntry = { place?: string; content?: string };
export type Base = Record<string, BaseEntry>;

/** Name, folder and position, as one comparable string. */
export const placeOf = (n: CloudNode) =>
  JSON.stringify([n.name, n.type, n.parentId, n.order]);
export const contentOf = (n: CloudNode) =>
  n.hash === null ? "" : `${n.encoding}:${n.hash}`;
export const baseOf = (n: CloudNode): BaseEntry => ({
  place: placeOf(n),
  content: contentOf(n),
});

export function toCloudNode(
  node: FsNode,
  hash: string | null,
  encoding: CloudNode["encoding"],
): CloudNode {
  return {
    id: node.id,
    name: node.name,
    type: node.type,
    parentId: node.parentId,
    order: node.order ?? null,
    createdAt: node.createdAt,
    updatedAt: node.updatedAt,
    hash,
    encoding,
  };
}

export function toFsNode(node: CloudNode): FsNode {
  const { id, name, type, parentId, order, createdAt, updatedAt } = node;
  return {
    id,
    name,
    type,
    parentId,
    createdAt,
    updatedAt,
    ...(order === null ? {} : { order }),
  };
}

/** Which side has the version to keep. */
type Side = "same" | "here" | "cloud";

export type Step<Remote extends CloudNode = CloudNode> =
  /** Only here: goes up. */
  | { kind: "push"; id: string; local: CloudNode }
  /** Only in the cloud: comes down. */
  | { kind: "pull"; id: string; remote: Remote }
  /** Deleted in the cloud, untouched here. */
  | { kind: "delete-here"; id: string; local: CloudNode }
  /** Deleted here, untouched in the cloud. */
  | { kind: "delete-cloud"; id: string; remote: Remote }
  /** On both sides, and different. `both` = its content changed twice. */
  | {
      kind: "merge";
      id: string;
      local: CloudNode;
      remote: Remote;
      place: Side;
      content: Side | "both";
    };

export type Plan<Remote extends CloudNode = CloudNode> = {
  steps: Step<Remote>[];
  /** Rows equal on both sides. */
  same: Remote[];
};

function pick(here: string, cloud: string, base?: string): Side | "both" {
  if (here === cloud) return "same";
  if (base === here) return "cloud";
  if (base === cloud) return "here";
  return "both";
}

/**
 * Compares the sides. `skipped` rows are left alone wherever they are;
 * `pinned` are the skipped rows that exist on this device, whose folders
 * must therefore stay.
 */
export function planSync<Remote extends CloudNode>({
  local,
  remote,
  base,
  skipped,
  pinned,
}: {
  local: ReadonlyMap<string, CloudNode>;
  remote: ReadonlyMap<string, Remote>;
  base: Base;
  skipped: ReadonlySet<string>;
  pinned: readonly { parentId: string | null }[];
}): Plan<Remote> {
  const steps = new Map<string, Step<Remote>>();
  const same: Remote[] = [];
  /** Folders of every row that will still exist. */
  const parents: (string | null)[] = pinned.map((n) => n.parentId);

  for (const id of new Set([...local.keys(), ...remote.keys()])) {
    if (skipped.has(id)) continue;
    const here = local.get(id);
    const cloud = remote.get(id);
    const was = base[id];
    const untouched = (n: CloudNode) =>
      was?.place === placeOf(n) && was.content === contentOf(n);
    if (here && cloud) {
      const content = pick(contentOf(here), contentOf(cloud), was?.content);
      let place = pick(placeOf(here), placeOf(cloud), was?.place);
      // Renamed or moved on both sides: the later one wins.
      if (place === "both") {
        place = here.updatedAt >= cloud.updatedAt ? "here" : "cloud";
      }
      parents.push(here.parentId, cloud.parentId);
      if (content === "same" && place === "same") same.push(cloud);
      else {
        steps.set(id, {
          kind: "merge",
          id,
          local: here,
          remote: cloud,
          place,
          content,
        });
      }
    } else if (here) {
      if (untouched(here)) {
        steps.set(id, { kind: "delete-here", id, local: here });
      } else {
        steps.set(id, { kind: "push", id, local: here });
        parents.push(here.parentId);
      }
    } else if (cloud) {
      if (untouched(cloud)) {
        steps.set(id, { kind: "delete-cloud", id, remote: cloud });
      } else {
        steps.set(id, { kind: "pull", id, remote: cloud });
        parents.push(cloud.parentId);
      }
    }
  }

  // A folder deleted on one side stays while anything inside it does.
  while (parents.length) {
    const id = parents.pop();
    const step = id ? steps.get(id) : undefined;
    if (step?.kind === "delete-here") {
      steps.set(step.id, { kind: "push", id: step.id, local: step.local });
      parents.push(step.local.parentId);
    } else if (step?.kind === "delete-cloud") {
      steps.set(step.id, { kind: "pull", id: step.id, remote: step.remote });
      parents.push(step.remote.parentId);
    }
  }
  return { steps: [...steps.values()], same };
}

/**
 * The plan for a download: everything the cloud has ends up here, also what
 * was deleted here. Nothing is deleted on this device.
 */
export function downloadOf<Remote extends CloudNode>(
  plan: Plan<Remote>,
): Plan<Remote> {
  return {
    same: plan.same,
    steps: plan.steps.flatMap((step): Step<Remote>[] => {
      if (step.kind === "delete-here") return [];
      if (step.kind !== "delete-cloud") return [step];
      return [{ kind: "pull", id: step.id, remote: step.remote }];
    }),
  };
}

/* ── What an upload sends ───────────────────────────────────────────── */

/**
 * The cloud's row after an upload, and the base to remember for it; null
 * when an upload has nothing to send for this step. Changes that only the
 * cloud has are left as they are there, and stay "unknown here" in the base.
 */
export function uploadOf(
  step: Step,
  was: BaseEntry | undefined,
): { node: CloudNode; base: BaseEntry; sendsContent: boolean } | null {
  if (step.kind === "push") {
    return {
      node: step.local,
      base: baseOf(step.local),
      sendsContent: step.local.hash !== null,
    };
  }
  if (step.kind !== "merge") return null;
  const { local, remote, place, content } = step;
  if (place !== "here" && content !== "here") return null;
  const placed = place === "here" ? local : remote;
  const filled = content === "here" ? local : remote;
  const node: CloudNode = {
    id: step.id,
    name: placed.name,
    type: placed.type,
    parentId: placed.parentId,
    order: placed.order,
    createdAt: remote.createdAt,
    updatedAt: filled.updatedAt,
    hash: filled.hash,
    encoding: filled.encoding,
  };
  return {
    node,
    base: {
      place: place === "cloud" ? was?.place : placeOf(node),
      content:
        content === "cloud" || content === "both"
          ? was?.content
          : contentOf(node),
    },
    sendsContent: content === "here" && local.hash !== null,
  };
}

/* ── Placing rows that come down ────────────────────────────────────── */

/**
 * Makes `incoming` rows safe to add to `nodes`: a folder that is not there,
 * or that would sit inside itself (A moved into B here, B into A in the
 * cloud), sends the row to the top level.
 */
export function placeIncoming(
  nodes: Readonly<Record<string, FsNode>>,
  incoming: readonly FsNode[],
): FsNode[] {
  const all: Record<string, FsNode> = { ...nodes };
  for (const node of incoming) all[node.id] = node;
  return incoming.map((node) => {
    const seen = new Set([node.id]);
    let at = node.parentId;
    let broken = at !== null && all[at]?.type !== "folder";
    while (at !== null && !broken) {
      if (seen.has(at)) broken = true;
      seen.add(at);
      at = all[at]?.parentId ?? null;
    }
    if (!broken) return node;
    const { order: _order, ...rest } = node;
    const placed: FsNode = { ...rest, parentId: null };
    all[node.id] = placed;
    return placed;
  });
}

/* ── For the pane ───────────────────────────────────────────────────── */

export type ChangeWhat =
  | "new"
  | "changed"
  | "moved"
  | "deleted"
  /** Only its position among its siblings. */
  | "order";

export type Change = {
  id: string;
  path: string;
  type: "file" | "folder";
  /** Which side did it. */
  where: "here" | "cloud" | "both";
  what: ChangeWhat;
};

function describe(step: Step): Pick<Change, "where" | "what"> {
  switch (step.kind) {
    case "push":
      return { where: "here", what: "new" };
    case "pull":
      return { where: "cloud", what: "new" };
    case "delete-here":
      return { where: "cloud", what: "deleted" };
    case "delete-cloud":
      return { where: "here", what: "deleted" };
    case "merge": {
      const { local, remote, place, content } = step;
      if (content === "both") return { where: "both", what: "changed" };
      const sides = new Set([place, content].filter((s) => s !== "same"));
      const where =
        sides.size === 2 ? "both" : sides.has("here") ? "here" : "cloud";
      if (content !== "same") return { where, what: "changed" };
      const renamed =
        local.name !== remote.name || local.parentId !== remote.parentId;
      return { where, what: renamed ? "moved" : "order" };
    }
  }
}

/** The plan as a list to show, sorted by path. */
export function listChanges(
  plan: Plan,
  local: ReadonlyMap<string, CloudNode>,
  remote: ReadonlyMap<string, CloudNode>,
): Change[] {
  const pathOf = (id: string) => {
    const parts: string[] = [];
    const seen = new Set<string>();
    let at: string | null = id;
    while (at !== null && !seen.has(at)) {
      seen.add(at);
      const node: CloudNode | undefined = local.get(at) ?? remote.get(at);
      if (!node) break;
      parts.unshift(node.name);
      at = node.parentId;
    }
    return parts.join(" / ");
  };
  return plan.steps
    .map((step) => ({
      id: step.id,
      path: pathOf(step.id),
      type: ("local" in step ? step.local : step.remote).type,
      ...describe(step),
    }))
    .sort((a, b) => a.path.localeCompare(b.path));
}
