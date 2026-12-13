import * as React from "react";

import {
  entriesOfDrop,
  type ImportEntry,
  planImport,
} from "@/lib/import-entries";
import type { AppThunk } from "@/store";
import { applyImport } from "@/store/actions";
import { uiActions } from "@/store/ui-slice";

/**
 * Hand-off between a drop and the import dialog. Dropped files that need a
 * look first — a folder tree, or names already taken — wait here (Files
 * can't live in Redux) while `ui.importParentId` opens the dialog on them.
 */

let pending: ImportEntry[] | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const fn of listeners) fn();
}

/** Entries waiting for the import dialog to review; null = none. */
export function usePendingImport() {
  return React.useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => pending,
  );
}

export function setPendingImport(entries: ImportEntry[] | null) {
  pending = entries;
  emit();
}

/* ---- Drops ------------------------------------------------------------- */

/**
 * The last drop's entries, taken while its event ran (`captureDrop`), so a
 * handler further down that only sees `File[]` can still walk folders.
 */
let captured: { files: File[]; entries: Promise<ImportEntry[]> } | null = null;

/**
 * Takes a drop's files and folders. Call inside the drop event (the
 * overlay does it in the capture phase, before the explorer's handlers).
 */
export function captureDrop(dt: DataTransfer | null) {
  if (!dt || !dt.types.includes("Files")) return;
  captured = { files: Array.from(dt.files), entries: entriesOfDrop(dt) };
}

/**
 * The walked entries of the drop that brought `files`, if it was captured;
 * otherwise the files as they are (no folders).
 */
export function droppedEntries(files: File[]): Promise<ImportEntry[]> {
  const hit = captured;
  captured = null;
  if (
    hit &&
    hit.files.length === files.length &&
    hit.files.every((f, i) => f === files[i] || f.name === files[i]?.name)
  ) {
    return hit.entries;
  }
  return Promise.resolve(files.map((file) => ({ file, folders: [] })));
}

/**
 * Imports dropped entries into `parentId`. A folder tree or a name that is
 * already taken opens the import dialog to review first; plain new files go
 * straight in. Resolves to the unsupported names (empty when the dialog
 * took over).
 */
export function routeImport(
  entries: ImportEntry[],
  parentId: string | null,
): AppThunk<Promise<string[]>> {
  return async (dispatch, getState) => {
    if (!entries.length) return [];
    const rows = planImport(getState().fs.nodes, entries, parentId);
    const review =
      entries.some((e) => e.folders.length > 0) ||
      rows.some((r) => r.supported && r.conflict);
    if (review) {
      setPendingImport(entries);
      dispatch(uiActions.importOpened(parentId));
      return [];
    }
    const result = await dispatch(applyImport(rows, {}, parentId));
    return result.unsupported;
  };
}
