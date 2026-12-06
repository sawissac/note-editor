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
    emptied(state) {
      state.entries = [];
    },
  },
});

export const trashActions = trashSlice.actions;
export default trashSlice.reducer;
