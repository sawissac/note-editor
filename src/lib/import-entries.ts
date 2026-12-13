/**
 * Files coming in from the computer, with the folders they sat in — so a
 * dropped or picked folder lands as the same tree — and the plan for
 * bringing them into the workspace: where each one goes, whether its type
 * is supported, and whether its name is already taken there.
 *
 * Sources:
 * - picked files / a picked folder (`<input webkitdirectory>`): the folder
 *   path comes from `webkitRelativePath` (or the `relativePath` / `path`
 *   that react-dropzone's file-selector sets on dropped files);
 * - a drop: `webkitGetAsEntry()` walks dropped directories. The entries must
 *   be taken while the drop event runs ({@link entriesOfDrop}); walking
 *   them may happen later.
 */
import { baseNameLength, isImportable } from "@/lib/file-types";
import { audioFormatOf } from "@/lib/audio-formats";
import { imageFormatOf } from "@/lib/image-formats";
import type { FsNode } from "@/store/fs-slice";
import { getPath } from "@/store/selectors";

export type ImportEntry = {
  file: File;
  /** Folders between the import target and the file, outermost first. */
  folders: string[];
};

/** What to do with a file whose name is already taken at its target. */
export type ImportChoice = "keep" | "replace" | "skip";

export type ImportPlanRow = {
  /** Stable while the dialog is open. */
  key: string;
  entry: ImportEntry;
  /** Name it gets in the workspace (images become `.img` files). */
  name: string;
  /** `sub/inner/a.md`, relative to the import target. */
  path: string;
  supported: boolean;
  /**
   * The name is taken where it lands: by a file (Replace is possible) or
   * by a folder (only Keep both or Skip). Null = free.
   */
  conflict: "file" | "folder" | null;
  /** The file Replace would overwrite. */
  existingId: string | null;
};

/** Folder segments of a picked / dropped file, from its relative path. */
function foldersOf(file: File): string[] {
  const f = file as File & { relativePath?: string; path?: string };
  const rel = file.webkitRelativePath || f.relativePath || f.path || "";
  const parts = rel
    .replace(/^\.?\/+/, "")
    .split("/")
    .filter((p) => p && p !== ".");
  parts.pop();
  return parts;
}

/** Picked or dropzone files, keeping the folders they came from. */
export function entriesFromFiles(files: File[]): ImportEntry[] {
  return files.map((file) => ({ file, folders: foldersOf(file) }));
}

type Walkable = FileSystemEntry;

function readAll(dir: FileSystemDirectoryEntry): Promise<FileSystemEntry[]> {
  const reader = dir.createReader();
  const out: FileSystemEntry[] = [];
  return new Promise((resolve, reject) => {
    // `readEntries` hands back at most ~100 at a time: read until empty.
    const next = () =>
      reader.readEntries((batch) => {
        if (!batch.length) resolve(out);
        else {
          out.push(...batch);
          next();
        }
      }, reject);
    next();
  });
}

function fileOf(entry: FileSystemFileEntry): Promise<File> {
  return new Promise((resolve, reject) => entry.file(resolve, reject));
}

async function walk(
  entry: Walkable,
  folders: string[],
  out: ImportEntry[],
): Promise<void> {
  if (entry.isFile) {
    try {
      out.push({
        file: await fileOf(entry as FileSystemFileEntry),
        folders,
      });
    } catch {
      // Unreadable (permissions, vanished): left out.
    }
    return;
  }
  if (!entry.isDirectory) return;
  const children = await readAll(entry as FileSystemDirectoryEntry).catch(
    () => [] as FileSystemEntry[],
  );
  for (const child of children) {
    await walk(child, [...folders, entry.name], out);
  }
}

/**
 * Takes what a drop carries — must run inside the drop event, before any
 * await. Resolves to every file, dropped folders walked. Falls back to the
 * plain file list when the browser has no entry API.
 */
export function entriesOfDrop(dt: DataTransfer): Promise<ImportEntry[]> {
  const items = Array.from(dt.items ?? []).filter((i) => i.kind === "file");
  const roots = items
    .map((i) =>
      typeof i.webkitGetAsEntry === "function" ? i.webkitGetAsEntry() : null,
    )
    .filter((e): e is FileSystemEntry => e !== null);
  const plain = Array.from(dt.files ?? []);
  if (!roots.length) return Promise.resolve(entriesFromFiles(plain));
  return (async () => {
    const out: ImportEntry[] = [];
    for (const root of roots) await walk(root, [], out);
    return out;
  })();
}

/**
 * Workspace name of an incoming file: `photo.png` → `photo.img`,
 * `song.mp3` → `song.audio`.
 */
export function importName(name: string) {
  const base = name.slice(0, baseNameLength(name));
  if (imageFormatOf(name)) return `${base}.img`;
  if (audioFormatOf(name)) return `${base}.audio`;
  return name;
}

function childNamed(
  nodes: Record<string, FsNode>,
  parentId: string | null,
  name: string,
) {
  const lower = name.toLowerCase();
  return Object.values(nodes).find(
    (n) => n.parentId === parentId && n.name.toLowerCase() === lower,
  );
}

/**
 * Where each entry lands under `parentId` and whether that spot is taken.
 * Existing folders on the way are reused (a folder import merges into a
 * folder of the same name). Two incoming files with one path: the later
 * one is a "file" conflict with nothing to replace (it keeps both).
 */
export function planImport(
  nodes: Record<string, FsNode>,
  entries: ImportEntry[],
  parentId: string | null,
): ImportPlanRow[] {
  const seen = new Set<string>();
  return entries.map((entry, i) => {
    const name = importName(entry.file.name);
    const supported = isImportable(entry.file.name);
    const path = [...entry.folders, name].join("/");
    let folderId: string | null = parentId;
    let reachable = true;
    for (const part of entry.folders) {
      const child = childNamed(nodes, folderId, part);
      if (child?.type !== "folder") {
        reachable = false;
        break;
      }
      folderId = child.id;
    }
    const existing = reachable ? childNamed(nodes, folderId, name) : undefined;
    const lower = path.toLowerCase();
    const twin = seen.has(lower);
    if (supported) seen.add(lower);
    return {
      key: `${i}:${path}`,
      entry,
      name,
      path,
      supported,
      conflict: existing
        ? existing.type === "file"
          ? "file"
          : "folder"
        : twin
          ? "file"
          : null,
      existingId: existing?.type === "file" ? existing.id : null,
    };
  });
}

/** Where an import lands, for the dialog: `notes / 2026` or "the top level". */
export function targetLabel(
  nodes: Record<string, FsNode>,
  parentId: string | null,
) {
  return parentId ? getPath(nodes, parentId).join(" / ") : "the top level";
}
