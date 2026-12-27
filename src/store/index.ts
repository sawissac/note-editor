import {
  type Action,
  combineReducers,
  configureStore,
  createListenerMiddleware,
  type ThunkAction,
} from "@reduxjs/toolkit";
import { useDispatch, useSelector, useStore } from "react-redux";

import { onLeave, pauseUnsaved } from "@/lib/leave-guard";
import { storage } from "@/lib/storage";
import fs, { type FsState, initialFsState } from "@/store/fs-slice";
import meta, { type MetaState, restoreMeta } from "@/store/meta-slice";
import settings, {
  initialSettingsState,
  type SettingsState,
} from "@/store/settings-slice";
import tabs, { initialTabsState, type TabsState } from "@/store/tabs-slice";
import trash, { initialTrashState, type TrashEntry } from "@/store/trash-slice";
import ui, {
  type HomeViewPrefs,
  initialHomeView,
  initialUiState,
  type WorkbenchMode,
} from "@/store/ui-slice";

const rootReducer = combineReducers({ fs, tabs, ui, settings, trash, meta });

export type RootState = ReturnType<typeof rootReducer>;

export type PersistedWorkspace = {
  version: 1;
  fs: Pick<FsState, "nodes" | "expanded" | "selectedId">;
  tabs: TabsState;
  sidebarOpen: boolean;
  /** Home mode was on (absent in older saves = off). */
  homeOpen?: boolean;
  /** Home's view settings (absent in older saves = defaults). */
  homeView?: HomeViewPrefs;
  /** Mode last chosen (absent in older saves = Home if it was open). */
  workbenchMode?: WorkbenchMode;
};

export const WORKSPACE_KEY = "workspace";
/** Meta key of the preferences that outlive the workspace (settings slice). */
export const SETTINGS_KEY = "settings";
/** Meta key of the trash entries (trash slice). */
export const TRASH_KEY = "trash";
/** Meta key of tags, saved searches and smart folders (meta slice). */
export const META_KEY = "workspace-meta";
/**
 * Meta key of what this device and the cloud last agreed on, per cloud tree
 * (`.storage` files, `cloud-actions.ts`).
 */
export const CLOUD_BASES_KEY = "cloud-bases";
/** Meta key of when each cloud tree was last synced from this device. */
export const CLOUD_RUNS_KEY = "cloud-runs";

type PersistedSettings = Pick<SettingsState, "disabledKinds">;

/**
 * Sees every dispatched action, with the state before and after it — for
 * code outside React that reacts to what the user does (`.logger` files,
 * `logger-runtime.ts`).
 */
export const actionListener = createListenerMiddleware();

/** Set by {@link suspendPersist}: no more workspace writes this session. */
let persistSuspended = false;

/**
 * Stops the store from writing the workspace back, pending writes included —
 * a full restore writes its own and reloads, and must not be overwritten.
 * Returns a function that resumes writing (for a restore that failed).
 */
export function suspendPersist() {
  persistSuspended = true;
  pauseUnsaved(true);
  return () => {
    persistSuspended = false;
    pauseUnsaved(false);
  };
}

/** Saved tabs over today's defaults; a split whose files are gone is dropped. */
function restoreTabs(saved: Partial<TabsState>): TabsState {
  const tabs = { ...initialTabsState, ...saved };
  const split = tabs.split;
  if (
    split &&
    (split.start === split.end ||
      !tabs.openIds.includes(split.start) ||
      !tabs.openIds.includes(split.end))
  ) {
    tabs.split = null;
  }
  if (tabs.split) tabs.activeId = tabs.split[tabs.split.focus];
  return tabs;
}

/** Reads the saved workspace and builds the store around it. */
export async function createAppStore() {
  const [saved, savedSettings, savedTrash, savedMeta] = await Promise.all([
    storage.getMeta<PersistedWorkspace>(WORKSPACE_KEY),
    storage.getMeta<PersistedSettings>(SETTINGS_KEY).catch(() => null),
    storage.getMeta<TrashEntry[]>(TRASH_KEY).catch(() => null),
    storage.getMeta<MetaState>(META_KEY).catch(() => null),
  ]);
  // Entries past their time are purged by `purgeExpiredTrash` at boot.
  const trashEntries = Array.isArray(savedTrash) ? savedTrash : [];
  const store = configureStore({
    reducer: rootReducer,
    middleware: (getDefault) => getDefault().prepend(actionListener.middleware),
    preloadedState: {
      ...(saved
        ? {
            fs: {
              ...initialFsState,
              ...saved.fs,
              selectedIds: saved.fs.selectedId ? [saved.fs.selectedId] : [],
              anchorId: saved.fs.selectedId,
            },
            tabs: restoreTabs(saved.tabs),
            ui: {
              ...initialUiState,
              sidebarOpen: saved.sidebarOpen,
              homeOpen: saved.homeOpen === true,
              homeView: { ...initialHomeView, ...saved.homeView },
              workbenchMode:
                saved.workbenchMode ??
                (saved.homeOpen === true ? "home" : "explorer"),
            },
          }
        : {}),
      settings: {
        ...initialSettingsState,
        disabledKinds: Array.isArray(savedSettings?.disabledKinds)
          ? savedSettings.disabledKinds
          : [],
      },
      trash: {
        ...initialTrashState,
        entries: trashEntries,
      },
      meta: restoreMeta(savedMeta),
    },
  });
  persist(store);
  persistSlice(
    store,
    SETTINGS_KEY,
    (s) => s.settings.disabledKinds,
    (s) => ({
      disabledKinds: s.settings.disabledKinds,
    }),
  );
  persistSlice(
    store,
    TRASH_KEY,
    (s) => s.trash.entries,
    (s) => s.trash.entries,
  );
  persistSlice(
    store,
    META_KEY,
    (s) => s.meta,
    (s) => s.meta,
  );
  return { store };
}

/**
 * A store that never touches IndexedDB itself: no saved workspace is read
 * and nothing is written back. Editors inside it still save file contents
 * through `storage`, so pair it with `keepStorageInMemory()`. For the
 * welcome page's live preview, which runs the real editors on sample files.
 */
export function createMemoryStore(preloadedState: Partial<RootState>) {
  return configureStore({ reducer: rootReducer, preloadedState });
}

/**
 * A write put off until changes pause for 250 ms, or until the page is hidden
 * or closed, whichever comes first. Returns the function that schedules it.
 */
function debouncedWrite(write: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const run = () => {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    if (!persistSuspended) write();
  };
  onLeave(run);
  return () => {
    clearTimeout(timer);
    timer = setTimeout(run, 250);
  };
}

/** Writes the workspace back to IndexedDB, debounced, whenever it changes. */
function persist(store: {
  getState(): RootState;
  subscribe(cb: () => void): () => void;
}) {
  let last: unknown[] = [];
  const schedule = debouncedWrite(() => {
    const s = store.getState();
    const payload: PersistedWorkspace = {
      version: 1,
      fs: {
        nodes: s.fs.nodes,
        expanded: s.fs.expanded,
        selectedId: s.fs.selectedId,
      },
      tabs: s.tabs,
      sidebarOpen: s.ui.sidebarOpen,
      homeOpen: s.ui.homeOpen,
      homeView: s.ui.homeView,
      workbenchMode: s.ui.workbenchMode,
    };
    void storage.setMeta(WORKSPACE_KEY, payload);
  });
  store.subscribe(() => {
    if (persistSuspended) return;
    const s = store.getState();
    const next = [
      s.fs.nodes,
      s.fs.expanded,
      s.fs.selectedId,
      s.tabs,
      s.ui.sidebarOpen,
      s.ui.homeOpen,
      s.ui.homeView,
      s.ui.workbenchMode,
    ];
    if (next.every((v, i) => v === last[i])) return;
    last = next;
    schedule();
  });
}

/**
 * Writes one slice back under its own meta key whenever `pick` changes
 * (by reference), debounced. Honors {@link suspendPersist}.
 */
function persistSlice(
  store: { getState(): RootState; subscribe(cb: () => void): () => void },
  key: string,
  pick: (s: RootState) => unknown,
  payload: (s: RootState) => unknown,
) {
  let last = pick(store.getState());
  const schedule = debouncedWrite(
    () => void storage.setMeta(key, payload(store.getState())),
  );
  store.subscribe(() => {
    if (persistSuspended) return;
    const next = pick(store.getState());
    if (next === last) return;
    last = next;
    schedule();
  });
}

export type AppStore = Awaited<ReturnType<typeof createAppStore>>["store"];
export type AppDispatch = AppStore["dispatch"];
export type AppThunk<R = void> = ThunkAction<R, RootState, unknown, Action>;

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
export const useAppStore = useStore.withTypes<AppStore>();
