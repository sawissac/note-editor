import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

import type { ExplorerSearchMode } from "@/store/ui-slice";

/**
 * Workspace metadata that is not a file: tags (and which files carry them),
 * saved searches and smart folders. Persisted under its own meta key
 * (`META_KEY` in `@/store`) and carried in workspace backups.
 */

/** Tag tints — names of the palette, mapped to CSS in `tag-chip.css`. */
export const TAG_COLORS = [
  "slate",
  "red",
  "orange",
  "amber",
  "green",
  "teal",
  "blue",
  "violet",
  "pink",
] as const;
export type TagColor = (typeof TAG_COLORS)[number];

export type Tag = { id: string; name: string; color: TagColor };

export type SavedSearch = {
  id: string;
  name: string;
  query: string;
  mode: ExplorerSearchMode;
  kinds: string[];
  tags: string[];
  createdAt: number;
};

/** What a smart folder keeps. Every set field must hold (AND). */
export type SmartRule = {
  /** File kinds (`FileKind`); empty = any. */
  kinds: string[];
  /** Tag ids the file must carry (all of them); empty = any. */
  tags: string[];
  /** Only files with no tag at all. */
  untagged?: boolean;
  /** Edited within this many days; null = any time. */
  editedWithinDays: number | null;
  /** Created within this many days; null = any time. */
  createdWithinDays?: number | null;
  /** Case-insensitive substring of the name; "" = any. */
  nameContains: string;
  /** Inside this folder (any depth); null = anywhere. */
  folderId: string | null;
  /** Link filter: "orphan" = nothing links here; "linked" = something does. */
  links: "any" | "orphan" | "linked";
  /** At least this many bytes / characters; null = any size. */
  minSize?: number | null;
};

export type SmartFolder = { id: string; name: string; rule: SmartRule };

export type MetaState = {
  tags: Record<string, Tag>;
  /** Node id → tag ids. */
  fileTags: Record<string, string[]>;
  savedSearches: SavedSearch[];
  smartFolders: SmartFolder[];
};

export const initialMetaState: MetaState = {
  tags: {},
  fileTags: {},
  savedSearches: [],
  smartFolders: [],
};

export const EMPTY_RULE: SmartRule = {
  kinds: [],
  tags: [],
  untagged: false,
  editedWithinDays: null,
  createdWithinDays: null,
  nameContains: "",
  folderId: null,
  links: "any",
  minSize: null,
};

/** Reads a saved meta blob defensively (older or damaged saves). */
export function restoreMeta(saved: unknown): MetaState {
  if (!saved || typeof saved !== "object") return initialMetaState;
  const s = saved as Partial<MetaState>;
  return {
    tags: s.tags && typeof s.tags === "object" ? s.tags : {},
    fileTags: s.fileTags && typeof s.fileTags === "object" ? s.fileTags : {},
    savedSearches: Array.isArray(s.savedSearches) ? s.savedSearches : [],
    smartFolders: Array.isArray(s.smartFolders) ? s.smartFolders : [],
  };
}

const newId = () => crypto.randomUUID();

const metaSlice = createSlice({
  name: "meta",
  initialState: initialMetaState,
  reducers: {
    tagCreated: {
      reducer(state, action: PayloadAction<Tag>) {
        state.tags[action.payload.id] = action.payload;
      },
      prepare(input: { name: string; color: TagColor; id?: string }) {
        return {
          payload: {
            id: input.id ?? newId(),
            name: input.name.trim(),
            color: input.color,
          },
        };
      },
    },
    tagUpdated(
      state,
      action: PayloadAction<{ id: string; name?: string; color?: TagColor }>,
    ) {
      const tag = state.tags[action.payload.id];
      if (!tag) return;
      if (action.payload.name !== undefined)
        tag.name = action.payload.name.trim();
      if (action.payload.color !== undefined) tag.color = action.payload.color;
    },
    tagDeleted(state, action: PayloadAction<string>) {
      const id = action.payload;
      delete state.tags[id];
      for (const [nodeId, list] of Object.entries(state.fileTags)) {
        const next = list.filter((t) => t !== id);
        if (next.length) state.fileTags[nodeId] = next;
        else delete state.fileTags[nodeId];
      }
      for (const search of state.savedSearches) {
        search.tags = search.tags.filter((t) => t !== id);
      }
      for (const folder of state.smartFolders) {
        folder.rule.tags = folder.rule.tags.filter((t) => t !== id);
      }
    },
    /** Adds (`on`) or removes one tag on several nodes. */
    tagAssigned(
      state,
      action: PayloadAction<{ nodeIds: string[]; tagId: string; on: boolean }>,
    ) {
      const { nodeIds, tagId, on } = action.payload;
      if (!state.tags[tagId]) return;
      for (const nodeId of nodeIds) {
        const list = state.fileTags[nodeId] ?? [];
        const has = list.includes(tagId);
        if (on && !has) state.fileTags[nodeId] = [...list, tagId];
        if (!on && has) {
          const next = list.filter((t) => t !== tagId);
          if (next.length) state.fileTags[nodeId] = next;
          else delete state.fileTags[nodeId];
        }
      }
    },
    /** Replaces one node's tags. */
    nodeTagsSet(
      state,
      action: PayloadAction<{ nodeId: string; tagIds: string[] }>,
    ) {
      const ids = action.payload.tagIds.filter((t) => state.tags[t]);
      if (ids.length) state.fileTags[action.payload.nodeId] = ids;
      else delete state.fileTags[action.payload.nodeId];
    },
    /** Drops tag links of nodes not in `keep` (purged files). */
    fileTagsPruned(state, action: PayloadAction<string[]>) {
      const keep = new Set(action.payload);
      for (const nodeId of Object.keys(state.fileTags)) {
        if (!keep.has(nodeId)) delete state.fileTags[nodeId];
      }
    },
    searchSaved: {
      reducer(state, action: PayloadAction<SavedSearch>) {
        state.savedSearches.push(action.payload);
      },
      prepare(input: Omit<SavedSearch, "id" | "createdAt">) {
        return {
          payload: { ...input, id: newId(), createdAt: Date.now() },
        };
      },
    },
    searchUpdated(
      state,
      action: PayloadAction<{ id: string } & Partial<Omit<SavedSearch, "id">>>,
    ) {
      const i = state.savedSearches.findIndex(
        (s) => s.id === action.payload.id,
      );
      if (i >= 0)
        state.savedSearches[i] = {
          ...state.savedSearches[i],
          ...action.payload,
        };
    },
    searchDeleted(state, action: PayloadAction<string>) {
      state.savedSearches = state.savedSearches.filter(
        (s) => s.id !== action.payload,
      );
    },
    /** Adds a smart folder, or replaces the one with the same id. */
    smartFolderSaved(state, action: PayloadAction<SmartFolder>) {
      const i = state.smartFolders.findIndex((f) => f.id === action.payload.id);
      if (i >= 0) state.smartFolders[i] = action.payload;
      else state.smartFolders.push(action.payload);
    },
    smartFolderDeleted(state, action: PayloadAction<string>) {
      state.smartFolders = state.smartFolders.filter(
        (f) => f.id !== action.payload,
      );
    },
    /** A backup replaced the workspace, or merged into it. */
    metaReplaced(_state, action: PayloadAction<MetaState>) {
      return restoreMeta(action.payload);
    },
    /**
     * Merges another workspace's meta (a backup added as a folder): tags
     * match by name (case-insensitive), `idMap` maps the backup's node ids
     * to the new ones. Saved searches and smart folders are appended.
     */
    metaMerged(
      state,
      action: PayloadAction<{ meta: MetaState; idMap: Record<string, string> }>,
    ) {
      const { meta, idMap } = action.payload;
      const tagMap = new Map<string, string>();
      for (const tag of Object.values(meta.tags ?? {})) {
        const same = Object.values(state.tags).find(
          (t) => t.name.toLowerCase() === tag.name.toLowerCase(),
        );
        if (same) tagMap.set(tag.id, same.id);
        else {
          const id = newId();
          state.tags[id] = { ...tag, id };
          tagMap.set(tag.id, id);
        }
      }
      for (const [nodeId, list] of Object.entries(meta.fileTags ?? {})) {
        const target = idMap[nodeId];
        if (!target) continue;
        const ids = list
          .map((t) => tagMap.get(t))
          .filter((t): t is string => !!t);
        if (ids.length)
          state.fileTags[target] = [
            ...new Set([...(state.fileTags[target] ?? []), ...ids]),
          ];
      }
    },
  },
});

export const metaActions = metaSlice.actions;
export default metaSlice.reducer;
