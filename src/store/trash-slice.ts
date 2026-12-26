import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { FsNode } from "@/store/fs-slice";

/** How long a deleted item waits in the trash before it is purged. */
export const TRASH_DAYS = 30;

/**
 * One delete: the rows the user picked plus everything inside the folders
 * among them. Their content stays in storage until the entry is purged, so
 * a restore puts back exactly what was there.
 */
export type TrashEntry = {
  id: string;
  deletedAt: number;
  /** The rows that were picked (top level of the delete). */
  rootIds: string[];
  /** Every removed node, roots and descendants, as they were. */
  nodes: FsNode[];
  /** Where each root lived, `notes / plan.md`, for the trash list. */
  paths: string[];
  /** Files among them that were open in tabs: a restore reopens them. */
  openIds?: string[];
};

export type TrashState = { entries: TrashEntry[] };

export const initialTrashState: TrashState = { entries: [] };

/** Where a deleted row lived, going by the path of the root it is under. */
function pathInEntry(entry: TrashEntry, node: FsNode): string {
  const root = entry.rootIds.indexOf(node.id);
  if (root >= 0) return entry.paths[root];
  const parent = entry.nodes.find((n) => n.id === node.parentId);
  return parent ? `${pathInEntry(entry, parent)} / ${node.name}` : node.name;
}

const trashSlice = createSlice({
  name: "trash",
  initialState: initialTrashState,
  reducers: {
    added(state, action: PayloadAction<TrashEntry>) {
      state.entries.unshift(action.payload);
    },
    /** Restored or purged: the entry leaves the trash. */
    removed(state, action: PayloadAction<string[]>) {
      const gone = new Set(action.payload);
      state.entries = state.entries.filter((e) => !gone.has(e.id));
    },
    /**
     * A deleted file gets a new id, because its old one is needed again: the
     * cloud's version comes back under it. Its content must be copied first.
     */
    fileRenewed(state, action: PayloadAction<{ from: string; to: string }>) {
      const { from, to } = action.payload;
      const renew = (id: string) => (id === from ? to : id);
      for (const entry of state.entries) {
        for (const node of entry.nodes) node.id = renew(node.id);
        entry.rootIds = entry.rootIds.map(renew);
        entry.openIds = entry.openIds?.map(renew);
      }
    },
    /**
     * Rows that are in the tree again without a restore. They leave the
     * trash, or purging it would take the content of a live file.
     */
    nodesReturned(state, action: PayloadAction<string[]>) {
      const back = new Set(action.payload);
      state.entries = state.entries.flatMap((entry) => {
        const nodes = entry.nodes.filter((n) => !back.has(n.id));
        if (nodes.length === entry.nodes.length) return [entry];
        if (!nodes.length) return [];
        const left = new Set(nodes.map((n) => n.id));
        // What was inside a returned folder stands on its own from now on.
        const roots = nodes.filter((n) => !n.parentId || !left.has(n.parentId));
        return [
          {
            ...entry,
            nodes,
            rootIds: roots.map((n) => n.id),
            paths: roots.map((n) => pathInEntry(entry, n)),
            openIds: entry.openIds?.filter((id) => left.has(id)),
          },
        ];
      });
    },
    emptied(state) {
      state.entries = [];
    },
  },
});

export const trashActions = trashSlice.actions;
export default trashSlice.reducer;
