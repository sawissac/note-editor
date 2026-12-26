/**
 * Upload, Download and Sync for `.storage` files. They run only when their
 * button is pressed. Upload sends this device's changes to the cloud;
 * Download brings the cloud's files here; Sync brings the cloud's changes
 * here, then uploads. `cloud-plan.ts` decides what differs, `cloud-api.ts`
 * talks to the server.
 */
import * as React from "react";

import { saveAllOpenEditors } from "@/features/editors/pane-context";
import {
  CloudError,
  commitTree,
  type Connection,
  downloadContent,
  dropUnused,
  eachLimited,
  fetchManifest,
  hashContent,
  type Manifest,
  uploadContent,
  wipeFiles,
} from "@/lib/cloud-api";
import {
  type Base,
  baseOf,
  type Change,
  type CloudNode,
  contentOf,
  downloadOf,
  listChanges,
  placeIncoming,
  type Plan,
  planSync,
  toCloudNode,
  toFsNode,
  uploadOf,
} from "@/lib/cloud-plan";
import { recordSnapshot } from "@/lib/file-history";
import { type FileKind, isVersioned, kindOf } from "@/lib/file-types";
import { type FileContent, storage } from "@/lib/storage";
import { type AppThunk, CLOUD_BASES_KEY, CLOUD_RUNS_KEY } from "@/store";
import { deleteNodes } from "@/store/actions";
import { type FsNode, fsActions } from "@/store/fs-slice";
import { uniqueName } from "@/store/selectors";
import { trashActions } from "@/store/trash-slice";
import { uiActions } from "@/store/ui-slice";

/* ── What both sides last agreed on ─────────────────────────────────── */

type Bases = Record<string, Base>;

/** By the id of the cloud tree, so another account never reads this one's. */
async function readBase(tree: string | null): Promise<Base> {
  if (!tree) return {};
  return (await storage.getMeta<Bases>(CLOUD_BASES_KEY))?.[tree] ?? {};
}

async function writeBase(tree: string | null, base: Base) {
  if (!tree) return;
  const all = (await storage.getMeta<Bases>(CLOUD_BASES_KEY)) ?? {};
  await storage.setMeta(CLOUD_BASES_KEY, { ...all, [tree]: base });
}

export type CloudRun = "upload" | "download" | "sync";
type LastRun = { how: CloudRun; at: number };
type Runs = Record<string, LastRun>;

async function writeRun(tree: string | null, how: CloudRun) {
  if (!tree) return;
  const all = (await storage.getMeta<Runs>(CLOUD_RUNS_KEY)) ?? {};
  await storage.setMeta(CLOUD_RUNS_KEY, {
    ...all,
    [tree]: { how, at: Date.now() },
  });
}

/** Drops what is remembered about a cloud tree that no longer exists. */
async function forgetTree(tree: string | null) {
  if (!tree) return;
  for (const key of [CLOUD_BASES_KEY, CLOUD_RUNS_KEY]) {
    const all = await storage.getMeta<Record<string, unknown>>(key);
    if (!all) continue;
    const { [tree]: _gone, ...rest } = all;
    await storage.setMeta(key, rest);
  }
}

/* ── The one running job ────────────────────────────────────────────── */

export type CloudJob = {
  fileId: string;
  phase: "compare" | "down" | "up" | "finish" | "wipe";
  done: number;
  /** 0 = unknown. */
  total: number;
};

let job: CloudJob | null = null;
const listeners = new Set<() => void>();

function setJob(next: CloudJob | null) {
  job = next;
  for (const fn of listeners) fn();
}

const subscribeJob = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** The upload, download or sync under way, from whichever `.storage` file. */
export function useCloudJob() {
  return React.useSyncExternalStore(subscribeJob, () => job);
}

/* ── Comparing ──────────────────────────────────────────────────────── */

/** The app's own views, and the connection itself: never uploaded. */
const NEVER: ReadonlySet<FileKind> = new Set([
  "storage",
  "appinfo",
  "appstate",
]);
const SECRET: ReadonlySet<FileKind> = new Set(["env", "apikeys"]);

const isLeftOut = (
  node: { name: string; type: string },
  includeSecrets: boolean,
) => {
  if (node.type !== "file") return false;
  const kind = kindOf(node.name);
  return NEVER.has(kind) || (SECRET.has(kind) && !includeSecrets);
};

type Comparison = {
  connection: Connection;
  base: Base;
  manifest: Manifest;
  local: Map<string, CloudNode>;
  remote: Map<string, CloudNode>;
  plan: Plan;
  /** Secret files that are only in the cloud, and stay there. */
  secretsLeft: number;
};

/** Reads both sides and compares them. */
function compare(
  connection: Connection,
  includeSecrets: boolean,
): AppThunk<Promise<Comparison>> {
  return async (_dispatch, getState) => {
    // What is on screen counts, not only what is saved.
    await saveAllOpenEditors();
    const manifest = await fetchManifest(connection);
    const nodes = Object.values(getState().fs.nodes);
    const skipped = new Set<string>();
    const pinned: FsNode[] = [];
    const local = new Map<string, CloudNode>();
    await eachLimited(nodes, 6, async (node) => {
      if (isLeftOut(node, includeSecrets)) {
        skipped.add(node.id);
        pinned.push(node);
        return;
      }
      const content =
        node.type === "file" ? await storage.getContent(node.id) : null;
      local.set(
        node.id,
        content === null
          ? toCloudNode(node, null, null)
          : toCloudNode(
              node,
              await hashContent(content),
              typeof content === "string" ? "text" : "bytes",
            ),
      );
    });
    const remote = new Map(manifest.nodes.map((n) => [n.id, n]));
    for (const node of remote.values()) {
      if (isLeftOut(node, includeSecrets)) skipped.add(node.id);
    }
    const base = await readBase(manifest.tree);
    return {
      connection,
      base,
      manifest,
      local,
      remote,
      plan: planSync({ local, remote, base, skipped, pinned }),
      secretsLeft: manifest.nodes.filter(
        (n) => skipped.has(n.id) && !getState().fs.nodes[n.id],
      ).length,
    };
  };
}

/* ── Down ───────────────────────────────────────────────────────────── */

/** `notes.md` → `notes (cloud copy).md`. */
function copyName(name: string) {
  const dot = name.lastIndexOf(".");
  return dot > 0
    ? `${name.slice(0, dot)} (cloud copy)${name.slice(dot)}`
    : `${name} (cloud copy)`;
}

type PullResult = { received: number; removed: number; copies: string[] };

/** Brings the cloud's changes to this device. */
function pull(fileId: string, from: Comparison): AppThunk<Promise<PullResult>> {
  return async (dispatch, getState) => {
    const { plan, manifest, connection } = from;
    const base: Base = { ...from.base };
    for (const node of plan.same) base[node.id] = baseOf(node);

    const wanted = plan.steps.filter(
      (s) =>
        s.kind === "pull" ||
        (s.kind === "merge" && (s.content === "cloud" || s.content === "both")),
    );
    /** Rows whose cloud version could not be taken in: left for next time. */
    const missed = new Set<string>();
    const incoming: FsNode[] = [];
    const replaced: string[] = [];
    const copies: string[] = [];
    const trashed = new Set(
      getState().trash.entries.flatMap((e) => e.nodes.map((n) => n.id)),
    );
    let done = 0;
    setJob({ fileId, phase: "down", done, total: wanted.length });

    await eachLimited(wanted, 4, async (step) => {
      if (step.kind !== "pull" && step.kind !== "merge") return;
      const { remote } = step;
      const content =
        remote.hash === null
          ? null
          : await downloadContent(connection, remote.hash, remote.encoding);
      if (step.kind === "pull") {
        const old = trashed.has(step.id)
          ? await storage.getContent(step.id)
          : null;
        if (old !== null && (await hashContent(old)) !== remote.hash) {
          // The deleted version is another one: the trash keeps it.
          const id = crypto.randomUUID();
          await storage.setContent(id, old);
          dispatch(trashActions.fileRenewed({ from: step.id, to: id }));
          if (content === null) await storage.removeContent(step.id);
        }
        if (content !== null) await storage.setContent(step.id, content);
      } else if (step.content === "both") {
        // Yours stays in place; the cloud's goes beside it.
        const { nodes } = getState().fs;
        const mine = nodes[step.id];
        if (mine && content !== null) {
          const taken = { ...nodes };
          for (const n of incoming) taken[n.id] = n;
          const copy: FsNode = {
            id: crypto.randomUUID(),
            name: uniqueName(taken, mine.parentId, copyName(mine.name)),
            type: "file",
            parentId: mine.parentId,
            createdAt: Date.now(),
            updatedAt: remote.updatedAt,
          };
          incoming.push(copy);
          copies.push(copy.name);
          await storage.setContent(copy.id, content);
        }
      } else {
        const old = await storage.getContent(step.id);
        const now = getState().fs.nodes[step.id];
        if (!now || now.updatedAt !== step.local.updatedAt) {
          // Edited or deleted while this was downloading: don't overwrite.
          missed.add(step.id);
        } else {
          const keep = (value: FileContent) =>
            recordSnapshot(step.id, value, { checkpoint: true }).catch(
              () => undefined,
            );
          const versioned = isVersioned(now.name);
          if (versioned && old !== null) await keep(old);
          if (content === null) await storage.removeContent(step.id);
          else {
            await storage.setContent(step.id, content);
            if (versioned) await keep(content);
          }
          replaced.push(step.id);
        }
      }
      setJob({
        fileId,
        phase: "down",
        done: ++done,
        total: wanted.length,
      });
    });

    // The tree changes in one go, once every content is in place.
    const { nodes } = getState().fs;
    const gone: string[] = [];
    let received = 0;
    for (const step of plan.steps) {
      if (step.kind === "delete-here") {
        const now = nodes[step.id];
        // Edited since it was compared: it stays, and goes up as new.
        if (now && now.updatedAt !== step.local.updatedAt) continue;
        if (now) gone.push(step.id);
        delete base[step.id];
      } else if (step.kind === "pull") {
        incoming.push(toFsNode(step.remote));
        base[step.id] = baseOf(step.remote);
        if (step.remote.type === "file") received++;
      } else if (step.kind === "merge" && !missed.has(step.id)) {
        const now = nodes[step.id];
        if (!now) continue;
        base[step.id] = baseOf(step.remote);
        const moved = step.place === "cloud";
        const filled = step.content === "cloud";
        if (!moved && !filled) continue;
        const next: FsNode = moved
          ? { ...toFsNode(step.remote), createdAt: now.createdAt }
          : { ...now };
        next.updatedAt = filled ? step.remote.updatedAt : now.updatedAt;
        incoming.push(next);
        if (filled || step.remote.name !== step.local.name) received++;
      }
    }
    const placed = placeIncoming(nodes, incoming);
    // Two files made on two devices may share a name.
    const all = { ...nodes };
    for (const id of gone) delete all[id];
    for (const node of placed) all[node.id] = node;
    const named = placed.map((node) => {
      const name = uniqueName(all, node.parentId, node.name, node.id);
      const next = name === node.name ? node : { ...node, name };
      all[node.id] = next;
      return next;
    });
    if (named.length) {
      dispatch(fsActions.nodesAdded(named));
      dispatch(trashActions.nodesReturned(named.map((n) => n.id)));
    }
    if (replaced.length) dispatch(uiActions.contentReplaced(replaced));
    const removed = gone.filter((id) => nodes[id].type === "file").length;
    if (gone.length) dispatch(deleteNodes(gone));
    await writeBase(manifest.tree, base);
    return { received, removed, copies };
  };
}

/* ── Up ─────────────────────────────────────────────────────────────── */

type PushResult = {
  sent: number;
  deleted: number;
  /** Rows that only a Sync settles. */
  waiting: number;
  /** Files Supabase refused for their size. */
  tooBig: string[];
};

/** Sends this device's changes to the cloud. */
function push(
  fileId: string,
  from: Comparison,
  confirmDeletes: (paths: string[]) => Promise<boolean>,
): AppThunk<Promise<PushResult & { tree: string | null }>> {
  return async () => {
    const { plan, manifest, connection, local, remote } = from;
    const base: Base = { ...from.base };
    for (const node of plan.same) base[node.id] = baseOf(node);

    let deletes = plan.steps.filter((s) => s.kind === "delete-cloud");
    const files = deletes.filter((s) => s.remote.type === "file");
    if (files.length) {
      const doomed = new Set(files.map((s) => s.id));
      const paths = listChanges(plan, local, remote)
        .filter((c) => doomed.has(c.id))
        .map((c) => c.path);
      if (!(await confirmDeletes(paths))) deletes = [];
    }

    let uploads = plan.steps.flatMap((step) => {
      const upload = uploadOf(step, from.base[step.id]);
      return upload ? [upload] : [];
    });
    const known = new Set(manifest.nodes.map((n) => n.hash));
    const contents = uploads.filter(
      (u) => u.sendsContent && !known.has(u.node.hash),
    );
    let done = 0;
    setJob({ fileId, phase: "up", done, total: contents.length });
    const refused = new Map<string, string>();
    await eachLimited(contents, 4, async (upload) => {
      const { id, name } = upload.node;
      const content = (await storage.getContent(id)) ?? "";
      const hash = await hashContent(content);
      // Edited since it was compared: the newer content goes up.
      upload.node = {
        ...upload.node,
        hash,
        encoding: typeof content === "string" ? "text" : "bytes",
      };
      upload.base = { ...upload.base, content: contentOf(upload.node) };
      try {
        await uploadContent(connection, hash, content);
      } catch (error) {
        if (!(error instanceof CloudError && error.problem === "too-big")) {
          throw error;
        }
        refused.set(id, name);
      }
      setJob({
        fileId,
        phase: "up",
        done: ++done,
        total: contents.length,
      });
    });
    uploads = uploads.filter((u) => !refused.has(u.node.id));

    let { tree } = manifest;
    if (uploads.length || deletes.length) {
      setJob({ fileId, phase: "finish", done: 0, total: 0 });
      const committed = await commitTree(connection, {
        base: manifest.revision,
        upserts: uploads.map((u) => u.node),
        deletes: deletes.map((s) => s.id),
      });
      tree = committed.tree;
    }
    for (const upload of uploads) base[upload.node.id] = upload.base;
    for (const step of deletes) delete base[step.id];
    await writeBase(tree, base);
    // Only frees space: the upload itself is done.
    await dropUnused(connection).catch(() => undefined);
    return {
      tree,
      sent: uploads.filter((u) => u.node.type === "file").length,
      deleted: deletes.filter((s) => s.remote.type === "file").length,
      waiting: plan.steps.filter(
        (s) =>
          s.kind === "pull" ||
          s.kind === "delete-here" ||
          (s.kind === "merge" &&
            (s.content === "both" || s.content === "cloud")),
      ).length,
      tooBig: [...refused.values()],
    };
  };
}

/* ── What the pane calls ────────────────────────────────────────────── */

export type CloudState = {
  changes: Change[];
  /** Bytes stored. */
  used: number;
  /** Files stored. */
  files: number;
  /** Files, or newer versions of them, that this device doesn't have. */
  onlyInCloud: number;
  /** The last run from this device; null before the first. */
  lastRun: LastRun | null;
};

const BUSY = "An upload, download or sync is already running.";

/** Compares without changing anything, for the list in the pane. */
export function checkCloud(
  connection: Connection,
  includeSecrets: boolean,
): AppThunk<Promise<CloudState>> {
  return async (dispatch) => {
    const { plan, local, remote, manifest, base, secretsLeft } = await dispatch(
      compare(connection, includeSecrets),
    );
    const { tree } = manifest;
    const runs = await storage.getMeta<Runs>(CLOUD_RUNS_KEY);
    const missing = plan.steps.filter(
      (s) =>
        ((s.kind === "pull" || s.kind === "delete-cloud") &&
          s.remote.type === "file") ||
        (s.kind === "merge" && (s.content === "cloud" || s.content === "both")),
    );
    return {
      changes: listChanges(plan, local, remote),
      used: manifest.used,
      files: manifest.nodes.filter((n) => n.type === "file").length,
      onlyInCloud: missing.length + secretsLeft,
      // A replaced workspace starts without a base: its last run is not ours.
      lastRun: (tree && Object.keys(base).length && runs?.[tree]) || null,
    };
  };
}

export type CloudResult = PushResult &
  PullResult & {
    /** Secret files that are only in the cloud, and stayed there. */
    secretsLeft: number;
  };

/**
 * Upload, Download or Sync. `confirmDeletes` is asked, with the paths, before
 * files are deleted from the cloud; answering no keeps them there and carries
 * on with the rest. A download changes nothing in the cloud and deletes
 * nothing here.
 */
export function runCloud(
  fileId: string,
  connection: Connection,
  how: CloudRun,
  includeSecrets: boolean,
  confirmDeletes: (paths: string[]) => Promise<boolean>,
): AppThunk<Promise<CloudResult>> {
  return async (dispatch) => {
    if (job) throw new CloudError(BUSY);
    setJob({ fileId, phase: "compare", done: 0, total: 0 });
    try {
      let result: PullResult = { received: 0, removed: 0, copies: [] };
      let from = await dispatch(compare(connection, includeSecrets));
      const { secretsLeft } = from;
      if (how === "download") {
        from = { ...from, plan: downloadOf(from.plan) };
        result = await dispatch(pull(fileId, from));
        await writeRun(from.manifest.tree, how);
        const nothingSent = { sent: 0, deleted: 0, waiting: 0, tooBig: [] };
        return { ...result, ...nothingSent, secretsLeft };
      }
      if (how === "sync") {
        result = await dispatch(pull(fileId, from));
        setJob({ fileId, phase: "compare", done: 0, total: 0 });
        from = await dispatch(compare(connection, includeSecrets));
      }
      const { tree, ...sent } = await dispatch(
        push(fileId, from, confirmDeletes),
      );
      await writeRun(tree, how);
      return { ...result, ...sent, secretsLeft };
    } finally {
      setJob(null);
    }
  };
}

/**
 * Deletes every file this account has in the cloud, for good. Nothing changes
 * on this device, nor on others: their files count as new from then on.
 */
export function emptyCloud(
  fileId: string,
  connection: Connection,
): AppThunk<Promise<void>> {
  return async () => {
    if (job) throw new CloudError(BUSY);
    setJob({ fileId, phase: "wipe", done: 0, total: 0 });
    try {
      const { tree } = await fetchManifest(connection);
      await wipeFiles(connection, (done, total) =>
        setJob({ fileId, phase: "wipe", done, total }),
      );
      await forgetTree(tree);
    } finally {
      setJob(null);
    }
  };
}
