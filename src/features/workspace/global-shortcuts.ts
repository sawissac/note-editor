import * as React from "react";

import { isVersioned } from "@/lib/file-types";
import { effectiveKeys, GLOBAL_SHORTCUTS, matchesChord } from "@/lib/keymap";
import {
  type AppDispatch,
  type RootState,
  useAppDispatch,
  useAppStore,
} from "@/store";
import { fsActions, type NodeType } from "@/store/fs-slice";
import { getTargetFolderId, selectHasNodes } from "@/store/selectors";
import { tabsActions } from "@/store/tabs-slice";
import { uiActions } from "@/store/ui-slice";

/**
 * What each global shortcut does. Returns false when it does not apply
 * right now (no file open, empty workspace) so the key press is left alone.
 */
export const GLOBAL_COMMANDS: Record<
  string,
  (dispatch: AppDispatch, state: RootState) => boolean
> = {
  "quick-open": (dispatch) => {
    dispatch(uiActions.quickOpenStarted(""));
    return true;
  },
  "command-palette": (dispatch) => {
    dispatch(uiActions.quickOpenStarted(":"));
    return true;
  },
  "search-in-files": (dispatch) => {
    dispatch(uiActions.quickOpenStarted("#"));
    return true;
  },
  // Needs a file on screen; otherwise the browser's own find runs.
  find: (dispatch, state) => {
    if (!state.tabs.activeId || state.ui.homeOpen) return false;
    dispatch(uiActions.findOpened({ replace: false }));
    return true;
  },
  "find-replace": (dispatch, state) => {
    if (!state.tabs.activeId || state.ui.homeOpen) return false;
    dispatch(uiActions.findOpened({ replace: true }));
    return true;
  },
  "explorer-search": (dispatch, state) => {
    if (!selectHasNodes(state)) return false;
    dispatch(uiActions.explorerSearchFocused());
    return true;
  },
  "toggle-sidebar": (dispatch) => {
    dispatch(uiActions.sidebarToggled());
    return true;
  },
  "toggle-home": (dispatch) => {
    dispatch(uiActions.homeToggled());
    return true;
  },
  shortcuts: (dispatch) => {
    dispatch(uiActions.shortcutsOpenSet(true));
    return true;
  },
  "file-history": (dispatch, state) => {
    const id = state.tabs.activeId;
    const node = id ? state.fs.nodes[id] : undefined;
    if (!node || node.type !== "file" || !isVersioned(node.name)) {
      return false;
    }
    dispatch(uiActions.historyOpened(node.id));
    return true;
  },
  "open-trash": (dispatch) => {
    dispatch(uiActions.trashOpenSet(true));
    return true;
  },
  "new-file": (dispatch, state) => startCreate(dispatch, state, "file"),
  "new-folder": (dispatch, state) => startCreate(dispatch, state, "folder"),
  "close-tab": (dispatch, state) => {
    if (!state.tabs.activeId) return false;
    dispatch(tabsActions.closed(state.tabs.activeId));
    return true;
  },
};

function startCreate(
  dispatch: AppDispatch,
  state: RootState,
  nodeType: NodeType,
) {
  dispatch(uiActions.sidebarSet(true));
  dispatch(
    fsActions.draftStarted({
      mode: "create",
      nodeType,
      parentId: getTargetFolderId(state.fs.nodes, state.fs.selectedId),
    }),
  );
  return true;
}

/** Text fields, where a bare `?` is typing, not a shortcut. */
function isEditable(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.closest(
      "input, textarea, select, [contenteditable=true], .monaco-editor",
    ) !== null
  );
}

/**
 * One window-wide listener for every global shortcut in `@/lib/keymap`,
 * honouring the `app.keymap` overrides. Capture phase, so editors that stop
 * key events inside them (Word / Excel) don't swallow ⌘P. A bare `?`
 * outside a text field also opens the cheat sheet.
 */
export function useGlobalShortcuts() {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      const state = store.getState();
      const overrides = state.settings.keymap;
      for (const shortcut of GLOBAL_SHORTCUTS) {
        const keys = effectiveKeys(shortcut, overrides);
        if (!keys || !matchesChord(e, keys)) continue;
        if (!GLOBAL_COMMANDS[shortcut.id]?.(dispatch, state)) return;
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if (
        e.key === "?" &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        !isEditable(e.target)
      ) {
        e.preventDefault();
        dispatch(uiActions.shortcutsOpenSet(true));
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [dispatch, store]);
}
