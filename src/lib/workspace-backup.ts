/**
 * Whole-workspace backup: one JSON file holding everything the user made —
 * the explorer tree, open tabs, sidebar state, every file's content, and the
 * app's localStorage (running timers, saved PDF signatures, UI toggles).
 *
 * Text files are stored as UTF-8 strings; binary files (PDF, DOCX, XLSX,
 * images) as base64. Contents are keyed by file id, the same key IndexedDB
 * uses, so a restore can write them straight back. `path` is informational.
 *
 * Note: API-key files (`.gemini`, `.openrouter`) are included unmasked — a
 * backup that drops them could not be restored faithfully.
 */
import { format } from "date-fns";

import type { FileContent } from "@/lib/storage";
import type { FsNode } from "@/store/fs-slice";
import { type MetaState, restoreMeta } from "@/store/meta-slice";
import type { TabsState } from "@/store/tabs-slice";

export const BACKUP_FORMAT = "bento-workspace";
export const BACKUP_VERSION = 1;

export type BackupFile = {
  /** Slash-joined path in the explorer, for humans reading the file. */
  path: string;
  encoding: "utf8" | "base64";
  data: string;
};

export type WorkspaceBackup = {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  workspace: {
    fs: {
      nodes: Record<string, FsNode>;
      expanded: Record<string, true>;
      selectedId: string | null;
    };
    tabs: TabsState;
    sidebarOpen: boolean;
    /** Tags, saved searches and smart folders (absent in older backups). */
    meta?: MetaState;
  };
  /** File id → content. Files never saved have no entry. */
  files: Record<string, BackupFile>;
  /** Every localStorage entry of this origin, raw strings. */
  localStorage: Record<string, string>;
};

/** Base64 of a buffer without building a giant binary string. */
function toBase64(buffer: ArrayBuffer) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const url = reader.result as string;
      resolve(url.slice(url.indexOf(",") + 1));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([buffer]));
  });
}

function readLocalStorage() {
  const out: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key === null) continue;
      const value = localStorage.getItem(key);
      if (value !== null) out[key] = value;
    }
  } catch {
    // Storage blocked — the backup still carries the workspace and files.
  }
  return out;
}

export async function buildWorkspaceBackup(input: {
  workspace: WorkspaceBackup["workspace"];
  pathOf: (id: string) => string;
  readContent: (id: string) => Promise<FileContent | null>;
}): Promise<WorkspaceBackup> {
  const files: Record<string, BackupFile> = {};
  const fileNodes = Object.values(input.workspace.fs.nodes).filter(
    (n) => n.type === "file",
  );
  await Promise.all(
    fileNodes.map(async (node) => {
      const content = await input.readContent(node.id);
      if (content === null || content === undefined) return;
      files[node.id] =
        typeof content === "string"
          ? { path: input.pathOf(node.id), encoding: "utf8", data: content }
          : {
              path: input.pathOf(node.id),
              encoding: "base64",
              data: await toBase64(content),
            };
    }),
  );

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    workspace: input.workspace,
    files,
    localStorage: readLocalStorage(),
  };
}

export function backupFileName(date = new Date()) {
  return `bento-backup-${format(date, "yyyy-MM-dd-HHmm")}.json`;
}

/** Bytes of a base64 string. */
export function fromBase64(data: string): ArrayBuffer {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/**
 * Parses and checks a backup made by {@link buildWorkspaceBackup}. Throws an
 * `Error` with a message fit for the user when the file is not one.
 */
export function parseWorkspaceBackup(text: string): WorkspaceBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("This file is not valid JSON.");
  }
  if (!isRecord(raw) || raw.format !== BACKUP_FORMAT) {
    throw new Error("This file is not a Bento workspace backup.");
  }
  if (typeof raw.version !== "number" || raw.version > BACKUP_VERSION) {
    throw new Error(
      "This backup was made by a newer version of Bento — update the app first.",
    );
  }
  const ws = raw.workspace;
  if (!isRecord(ws) || !isRecord(ws.fs) || !isRecord(ws.fs.nodes)) {
    throw new Error("This backup has no workspace tree.");
  }
  for (const [id, node] of Object.entries(ws.fs.nodes)) {
    if (
      !isRecord(node) ||
      node.id !== id ||
      typeof node.name !== "string" ||
      (node.type !== "file" && node.type !== "folder") ||
      (node.parentId !== null && typeof node.parentId !== "string")
    ) {
      throw new Error("This backup's workspace tree is damaged.");
    }
  }
  // A row whose folder is missing would never show: lift it to the root.
  const nodes = ws.fs.nodes as Record<string, FsNode>;
  for (const node of Object.values(nodes)) {
    if (node.parentId !== null && nodes[node.parentId]?.type !== "folder") {
      node.parentId = null;
    }
  }
  const files = isRecord(raw.files) ? raw.files : {};
  for (const file of Object.values(files)) {
    if (
      !isRecord(file) ||
      typeof file.data !== "string" ||
      (file.encoding !== "utf8" && file.encoding !== "base64")
    ) {
      throw new Error("This backup's file contents are damaged.");
    }
  }
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: typeof raw.exportedAt === "string" ? raw.exportedAt : "",
    workspace: {
      fs: {
        nodes,
        expanded: isRecord(ws.fs.expanded)
          ? (ws.fs.expanded as Record<string, true>)
          : {},
        selectedId:
          typeof ws.fs.selectedId === "string" ? ws.fs.selectedId : null,
      },
      tabs: (isRecord(ws.tabs) ? ws.tabs : {}) as TabsState,
      sidebarOpen: ws.sidebarOpen !== false,
      ...(isRecord(ws.meta) ? { meta: restoreMeta(ws.meta) } : {}),
    },
    files: files as Record<string, BackupFile>,
    localStorage: isRecord(raw.localStorage)
      ? (Object.fromEntries(
          Object.entries(raw.localStorage).filter(
            ([, v]) => typeof v === "string",
          ),
        ) as Record<string, string>)
      : {},
  };
}

/** Bytes (binary) or characters (text) a backed-up file holds. */
export function backupFileSize(file: BackupFile | undefined) {
  if (!file) return 0;
  if (file.encoding === "utf8") return file.data.length;
  const pad = file.data.endsWith("==") ? 2 : file.data.endsWith("=") ? 1 : 0;
  return Math.max(0, Math.floor((file.data.length * 3) / 4) - pad);
}

/** What a backup holds, for the import dialog's summary. */
export function summarizeBackup(backup: WorkspaceBackup) {
  const nodes = Object.values(backup.workspace.fs.nodes);
  const meta = backup.workspace.meta;
  return {
    files: nodes.filter((n) => n.type === "file").length,
    folders: nodes.filter((n) => n.type === "folder").length,
    tags: meta ? Object.keys(meta.tags).length : 0,
    size: Object.values(backup.files).reduce(
      (sum, f) => sum + backupFileSize(f),
      0,
    ),
    exportedAt: backup.exportedAt ? new Date(backup.exportedAt) : null,
  };
}
