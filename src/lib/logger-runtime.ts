/**
 * Runs every `.logger` file, whether or not it is open: each action the user
 * takes (see {@link describe}) becomes one line, appended to the `.log`
 * file each enabled logger points at. Lines are batched for a moment so a
 * burst of actions is one write.
 */
import type { UnknownAction } from "@reduxjs/toolkit";

import { kindOf } from "@/lib/file-types";
import {
  formatLogLine,
  isLogFileName,
  type LogCategory,
  type LoggerDoc,
  parseLogger,
} from "@/lib/logger-doc";
import { storage } from "@/lib/storage";
import { actionListener, type AppStore, type RootState } from "@/store";
import { saveContent } from "@/store/actions";
import type { FsNode } from "@/store/fs-slice";
import { getPath } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";

/** Quiet time after the last action before lines are written. */
const FLUSH_MS = 400;
/** "Edited x" is written at most this often per file. */
const EDIT_EVERY_MS = 60_000;
/** A larger add (an import) is one summary line, not one line per file. */
const MAX_ADDED_LINES = 10;
/** Lines kept while waiting to be written; older ones are dropped. */
const MAX_PENDING = 1000;

type Entry = {
  time: number;
  category: LogCategory;
  message: string;
  /** For an edit: the file edited, so a logger's own `.log` is skipped. */
  fileId?: string;
  /**
   * Ids the action is about, each with its folders — a logger watching
   * picked files keeps the entry when any of them is picked. None for
   * workspace actions.
   */
  about?: string[];
};

const pathOf = (nodes: Record<string, FsNode>, id: string | null) =>
  id ? getPath(nodes, id).join("/") : "/";

/** `id` and every folder above it. */
function chain(nodes: Record<string, FsNode>, id: string) {
  const out = [id];
  for (let cur = nodes[id]?.parentId; cur; cur = nodes[cur]?.parentId) {
    out.push(cur);
  }
  return out;
}

/** The log lines one action makes, from the state before and after it. */
function describe(
  action: UnknownAction,
  before: RootState,
  after: RootState,
): Omit<Entry, "time">[] {
  const was = before.fs.nodes;
  const now = after.fs.nodes;
  const p = action.payload as never;
  switch (action.type) {
    case "fs/nodesAdded": {
      const added = (p as FsNode[]).filter((n) => !was[n.id]);
      if (added.length > MAX_ADDED_LINES) {
        return [
          {
            category: "files",
            message: `Added ${added.length} files and folders`,
            about: [...new Set(added.flatMap((n) => chain(now, n.id)))],
          },
        ];
      }
      return added.map((n) => ({
        category: "files",
        message: `Created ${n.type} ${pathOf(now, n.id)}`,
        about: chain(now, n.id),
      }));
    }
    case "fs/nodeRenamed": {
      const { id, name } = p as { id: string; name: string };
      const old = was[id];
      if (!old || old.name === name) return [];
      return [
        {
          category: "files",
          message: `Renamed ${pathOf(was, id)} → ${name}`,
          about: chain(now, id),
        },
      ];
    }
    case "fs/nodeMoved": {
      const { id } = p as { id: string };
      if (!was[id]) return [];
      return [
        {
          category: "files",
          message: `Moved ${pathOf(was, id)} → ${pathOf(now, id)}`,
          // Moving into or out of a picked folder counts either way.
          about: [...new Set([...chain(was, id), ...chain(now, id)])],
        },
      ];
    }
    case "fs/nodesRemoved": {
      const ids = new Set(p as string[]);
      const isInside = (id: string, folderId: string) => {
        for (let cur = was[id]?.parentId; cur; cur = was[cur]?.parentId) {
          if (cur === folderId) return true;
        }
        return false;
      };
      // A deleted folder takes its contents along: one line for the folder.
      return [...ids]
        .filter((id) => was[id] && !ids.has(was[id]!.parentId ?? ""))
        .map((id) => {
          const node = was[id]!;
          const inside = [...ids].filter((other) => isInside(other, id)).length;
          return {
            category: "files" as const,
            message:
              `Deleted ${node.type} ${pathOf(was, id)}` +
              (inside
                ? ` (and ${inside} item${inside === 1 ? "" : "s"} inside)`
                : ""),
            about: chain(was, id),
          };
        });
    }
    case "fs/nodeTouched": {
      const id = p as string;
      if (!now[id]) return [];
      return [
        {
          category: "edits",
          message: `Edited ${pathOf(now, id)}`,
          fileId: id,
          about: chain(now, id),
        },
      ];
    }
    case "ui/sidebarToggled":
    case "ui/sidebarSet":
      return before.ui.sidebarOpen === after.ui.sidebarOpen
        ? []
        : [
            {
              category: "workspace",
              message: after.ui.sidebarOpen
                ? "Showed the sidebar"
                : "Hid the sidebar",
            },
          ];
    case "ui/quickOpenSet":
    case "ui/quickOpenStarted":
      return !before.ui.quickOpen && after.ui.quickOpen
        ? [{ category: "workspace", message: "Opened quick open" }]
        : [];
    case "ui/importOpened":
      return [{ category: "workspace", message: "Opened file import" }];
    case "ui/unifiedExportSet":
      return p ? [{ category: "workspace", message: "Opened PDF export" }] : [];
    case "ui/workspaceImportSet":
      return p
        ? [{ category: "workspace", message: "Opened workspace import" }]
        : [];
  }
  if (!action.type.startsWith("tabs/")) return [];
  // Tabs: what opened and closed, whichever action did it.
  const out: Omit<Entry, "time">[] = [];
  const open = new Set(after.tabs.openIds);
  const wasOpen = new Set(before.tabs.openIds);
  for (const id of after.tabs.openIds) {
    if (!wasOpen.has(id)) {
      out.push({
        category: "tabs",
        message: `Opened ${pathOf(now, id)}`,
        about: chain(now, id),
      });
    }
  }
  for (const id of before.tabs.openIds) {
    if (!open.has(id) && was[id]) {
      out.push({
        category: "tabs",
        message: `Closed ${pathOf(was, id)}`,
        about: chain(was, id),
      });
    }
  }
  const split = after.tabs.split;
  if (split && !before.tabs.split) {
    out.push({
      category: "tabs",
      message: `Split view: ${pathOf(now, split.start)} | ${pathOf(now, split.end)}`,
      about: [...chain(now, split.start), ...chain(now, split.end)],
    });
  } else if (!split && before.tabs.split) {
    const { start, end } = before.tabs.split;
    out.push({
      category: "tabs",
      message: "Closed split view",
      about: [...chain(was, start), ...chain(was, end)],
    });
  }
  return out;
}

type Logger = { id: string; doc: LoggerDoc };

export function installLogger(store: AppStore) {
  /** Parsed `.logger` files, re-read when their `updatedAt` moves. */
  const docs = new Map<string, { at: number; doc: LoggerDoc }>();
  let loggers: Logger[] = [];
  let pending: Entry[] = [];
  const lastEdit = new Map<string, number>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let flushing = false;
  let again = false;

  /** Re-reads the workspace's `.logger` files (only the changed ones). */
  const refresh = async () => {
    const nodes = store.getState().fs.nodes;
    const files = Object.values(nodes).filter(
      (n) => n.type === "file" && kindOf(n.name) === "logger",
    );
    const next: Logger[] = [];
    for (const file of files) {
      const cached = docs.get(file.id);
      let doc = cached?.at === file.updatedAt ? cached.doc : undefined;
      if (!doc) {
        const text = await storage.getContent(file.id);
        doc = parseLogger(typeof text === "string" ? text : "");
        docs.set(file.id, { at: file.updatedAt, doc });
      }
      next.push({ id: file.id, doc });
    }
    for (const id of docs.keys()) if (!nodes[id]) docs.delete(id);
    loggers = next;
  };

  /**
   * Enabled loggers whose `.log` file still exists, by target id: for each,
   * the test an entry must pass for one of the loggers writing there.
   */
  const activeTargets = () => {
    const nodes = store.getState().fs.nodes;
    const out = new Map<string, Array<(e: Entry) => boolean>>();
    for (const { doc } of loggers) {
      const target = doc.target ? nodes[doc.target] : undefined;
      if (
        !doc.enabled ||
        !target ||
        target.type !== "file" ||
        !isLogFileName(target.name)
      ) {
        continue;
      }
      const picked = doc.scope === "picked" ? new Set(doc.files) : null;
      const accepts = (e: Entry) =>
        doc.events[e.category] &&
        (!picked || Boolean(e.about?.some((id) => picked.has(id))));
      out.set(target.id, [...(out.get(target.id) ?? []), accepts]);
    }
    return out;
  };

  const flush = async () => {
    if (flushing) {
      again = true;
      return;
    }
    flushing = true;
    try {
      await refresh();
      const entries = pending;
      pending = [];
      const targets = activeTargets();
      const nodes = store.getState().fs.nodes;
      // Writing a log (or saving a logger's settings) is not a user edit.
      const quiet = (e: Entry) =>
        e.fileId !== undefined &&
        (targets.has(e.fileId) ||
          kindOf(nodes[e.fileId]?.name ?? "") === "logger");
      const written: string[] = [];
      for (const [targetId, tests] of targets) {
        const lines = entries
          .filter((e) => !quiet(e) && tests.some((accepts) => accepts(e)))
          .map((e) => formatLogLine(e.time, e.category, e.message));
        if (!lines.length) continue;
        const current = await storage.getContent(targetId);
        const text = typeof current === "string" ? current : "";
        const sep = text && !text.endsWith("\n") ? "\n" : "";
        await store.dispatch(
          saveContent(targetId, `${text}${sep}${lines.join("\n")}\n`),
        );
        written.push(targetId);
      }
      // An open log shows the new lines.
      const open = new Set(store.getState().tabs.openIds);
      const reload = written.filter((id) => open.has(id));
      if (reload.length) store.dispatch(uiActions.contentReplaced(reload));
    } catch (error) {
      console.error("Logger failed", error);
    } finally {
      flushing = false;
      if (again) {
        again = false;
        schedule();
      }
    }
  };

  function schedule() {
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), FLUSH_MS);
  }

  void refresh();

  actionListener.startListening({
    predicate: () => true,
    effect: (action, api) => {
      const before = api.getOriginalState() as RootState;
      const after = api.getState() as RootState;
      const nodesChanged = before.fs.nodes !== after.fs.nodes;
      // Nothing to log into: only keep the logger list current.
      if (!loggers.length && !nodesChanged) return;
      const time = Date.now();
      for (const entry of describe(action, before, after)) {
        if (entry.fileId) {
          const last = lastEdit.get(entry.fileId) ?? 0;
          if (time - last < EDIT_EVERY_MS) continue;
          lastEdit.set(entry.fileId, time);
        }
        pending.push({ ...entry, time });
      }
      if (pending.length > MAX_PENDING) pending = pending.slice(-MAX_PENDING);
      if (pending.length || nodesChanged) schedule();
    },
  });
}
