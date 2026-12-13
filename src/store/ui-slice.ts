import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type SaveState = "saved" | "saving" | "error";

/**
 * Text selected in an editor and handed to a chat ("Ask AI"): it waits on
 * that chat's composer as a reference and goes with the next message.
 */
export type ChatReference = {
  /** The `.chat` file it goes to. */
  chatId: string;
  /** Where it came from, e.g. `notes/plan.md (lines 3–8)`. */
  path: string;
  /** Source workspace id, when the reference came from a file selection. */
  fileId?: string;
  content: string;
};

/** What the explorer's search bar matches against. */
export type ExplorerSearchMode = "name" | "content";

/** The explorer's search bar. Not persisted: a reload starts unfiltered. */
export type ExplorerSearch = {
  query: string;
  mode: ExplorerSearchMode;
  /** File kinds to keep (`FileKind` values); empty = every kind. */
  kinds: string[];
  /** Tag ids a file must carry (all of them); empty = no tag filter. */
  tags: string[];
};

export const initialExplorerSearch: ExplorerSearch = {
  query: "",
  mode: "name",
  kinds: [],
  tags: [],
};

/** Sections of the Workspace hub dialog (`WorkspaceHub`). */
export type HubSection =
  | "dashboard"
  | "smart"
  | "tags"
  | "searches"
  | "links"
  | "broken"
  | "duplicates"
  | "diagnostics"
  | "convert"
  | "templates";

/**
 * A jump into a file after it opens: the dual search bar is seeded with
 * `text` and lands on the `index`-th match (0-based, case-insensitive) in
 * the pane showing `fileId`.
 */
export type FindSeed = { fileId: string; text: string; index: number };

/** The convert dialog: files to convert, and a target picked up front. */
export type ConvertRequest = { ids: string[]; targetId?: string };

/** How Home shows the workspace; saved with it, so a reload keeps it. */
export type HomeViewPrefs = {
  /** "recent" = every file flat ("All files"); "folders" = walk the tree. */
  mode: "recent" | "folders";
  /** Folder shown in "folders"; null = the top level. */
  folderId: string | null;
  /**
   * Card order: a `SortKey` from `@/store/actions`, or "custom" = the
   * tree's manual order (set by dragging cards in Folders).
   */
  sort: "custom" | "name" | "name-desc" | "modified" | "created" | "type";
};

export const initialHomeView: HomeViewPrefs = {
  mode: "recent",
  folderId: null,
  sort: "modified",
};

export type UiState = {
  sidebarOpen: boolean;
  quickOpen: boolean;
  /** Text the quick-open box starts with: "" files, ":" commands, "#" search. */
  quickOpenPrefix: string;
  /** Folder an import dialog targets; `undefined` = closed, `null` = root. */
  importParentId: string | null | undefined;
  /** Rows waiting on the delete confirmation; empty = dialog closed. */
  deleteTargetIds: string[];
  saveState: Record<string, SaveState>;
  /** A freshly created file whose editor should take focus once. */
  focusRequestId: string | null;
  /** The unified PDF export dialog. */
  unifiedExportOpen: boolean;
  /** The workspace backup import dialog. */
  workspaceImportOpen: boolean;
  /** Dismissible message in the explorer footer (skipped imports, failed
   *  conversions); null = none. */
  explorerNotice: string | null;
  /** Selections waiting to be sent with a chat message. */
  chatReferences: ChatReference[];
  /**
   * A `.chat` made by `:ask` whose pane should answer its question as soon
   * as it has a key; cleared once it starts (or finds no key).
   */
  chatAutoReplyId: string | null;
  /**
   * Bumped when a file's stored content is replaced from outside its editor
   * (a `.link` run): an open editor re-reads the file. Not persisted.
   */
  contentRevision: Record<string, number>;
  explorerSearch: ExplorerSearch;
  /**
   * Set by ⌘⇧E / the palette: the explorer's search field should take
   * focus once it is on screen; the field clears it.
   */
  explorerSearchFocus: boolean;
  /**
   * Brief confirmation in the explorer footer ("Copied path"); the footer
   * clears it after a moment. Null = none.
   */
  explorerFlash: string | null;
  /**
   * "Moved to Trash · Undo" after a delete: the trash entry Undo restores.
   * Null = no toast.
   */
  trashToast: { entryId: string; message: string } | null;
  /** The Trash dialog. */
  trashOpen: boolean;
  /** File whose version history dialog is open; null = closed. */
  historyFileId: string | null;
  /** The keyboard shortcuts cheat sheet. */
  shortcutsOpen: boolean;
  /**
   * The dual search bar (find & replace across the panes on screen).
   * `seq` counts open requests, so ⌘F while it is open re-focuses it.
   */
  find: {
    open: boolean;
    replace: boolean;
    seq: number;
    /** Set by a search-result jump; the bar consumes it on open. */
    seed: FindSeed | null;
  };
  /** The Workspace hub dialog: its open section, or null = closed. */
  hubSection: HubSection | null;
  /** Item the open hub section should show first (a smart folder id, …). */
  hubFocus: string | null;
  /** Rows waiting in the bulk rename dialog; empty = closed. */
  bulkRenameIds: string[];
  /** Rows waiting in the "Move to…" dialog; empty = closed. */
  moveIds: string[];
  /** Rows whose tags the tag dialog edits; empty = closed. */
  tagTargetIds: string[];
  /** The convert (preview / batch) dialog; null = closed. */
  convertRequest: ConvertRequest | null;
  /**
   * Home mode: the workbench (explorer + editors) steps back and a grid of
   * file snapshots takes its place. Saved with the workspace, so a reload
   * comes back to Home.
   */
  homeOpen: boolean;
  homeView: HomeViewPrefs;
  /**
   * The mode the user last chose: "home" once Home opens (a file picked
   * there keeps it), "explorer" once the explorer is shown. Decides what
   * the tab bar offers while the explorer is hidden: Home, or the explorer
   * toggle.
   */
  workbenchMode: WorkbenchMode;
};

export type WorkbenchMode = "explorer" | "home";

export const initialUiState: UiState = {
  sidebarOpen: true,
  quickOpen: false,
  quickOpenPrefix: "",
  importParentId: undefined,
  deleteTargetIds: [],
  saveState: {},
  focusRequestId: null,
  unifiedExportOpen: false,
  workspaceImportOpen: false,
  explorerNotice: null,
  chatReferences: [],
  chatAutoReplyId: null,
  contentRevision: {},
  explorerSearch: initialExplorerSearch,
  explorerSearchFocus: false,
  explorerFlash: null,
  trashToast: null,
  trashOpen: false,
  historyFileId: null,
  shortcutsOpen: false,
  find: { open: false, replace: false, seq: 0, seed: null },
  hubSection: null,
  hubFocus: null,
  bulkRenameIds: [],
  moveIds: [],
  tagTargetIds: [],
  convertRequest: null,
  homeOpen: false,
  homeView: initialHomeView,
  workbenchMode: "explorer",
};

const uiSlice = createSlice({
  name: "ui",
  initialState: initialUiState,
  reducers: {
    sidebarToggled(state) {
      state.sidebarOpen = !state.sidebarOpen;
      if (state.sidebarOpen) state.workbenchMode = "explorer";
    },
    sidebarSet(state, action: PayloadAction<boolean>) {
      state.sidebarOpen = action.payload;
      if (action.payload) state.workbenchMode = "explorer";
    },
    quickOpenSet(state, action: PayloadAction<boolean>) {
      state.quickOpen = action.payload;
      if (action.payload) state.quickOpenPrefix = "";
    },
    /** Opens quick open already in a mode, e.g. ":" for commands. */
    quickOpenStarted(state, action: PayloadAction<string>) {
      state.quickOpen = true;
      state.quickOpenPrefix = action.payload;
    },
    importOpened(state, action: PayloadAction<string | null>) {
      state.importParentId = action.payload;
    },
    importClosed(state) {
      state.importParentId = undefined;
    },
    /** One id, several (a multi-selection), or null to close the dialog. */
    deleteRequested(state, action: PayloadAction<string | string[] | null>) {
      const p = action.payload;
      state.deleteTargetIds = p === null ? [] : typeof p === "string" ? [p] : p;
    },
    unifiedExportSet(state, action: PayloadAction<boolean>) {
      state.unifiedExportOpen = action.payload;
    },
    workspaceImportSet(state, action: PayloadAction<boolean>) {
      state.workspaceImportOpen = action.payload;
    },
    explorerNoticeSet(state, action: PayloadAction<string | null>) {
      state.explorerNotice = action.payload;
    },
    explorerSearchSet(state, action: PayloadAction<Partial<ExplorerSearch>>) {
      state.explorerSearch = { ...state.explorerSearch, ...action.payload };
    },
    /** Empties the query and the kind filter; the mode stays. */
    explorerSearchCleared(state) {
      state.explorerSearch.query = "";
      state.explorerSearch.kinds = [];
      state.explorerSearch.tags = [];
    },
    /** Shows the sidebar and asks its search field to take focus. */
    explorerSearchFocused(state) {
      state.sidebarOpen = true;
      state.homeOpen = false;
      state.workbenchMode = "explorer";
      state.explorerSearchFocus = true;
    },
    explorerFlashSet(state, action: PayloadAction<string | null>) {
      state.explorerFlash = action.payload;
    },
    explorerSearchFocusHandled(state) {
      state.explorerSearchFocus = false;
    },
    chatReferenceAdded(state, action: PayloadAction<ChatReference>) {
      state.chatReferences.push(action.payload);
    },
    /** Drops one waiting reference (by index among the chat's own). */
    chatReferenceRemoved(
      state,
      action: PayloadAction<{ chatId: string; index: number }>,
    ) {
      const { chatId, index } = action.payload;
      let seen = -1;
      state.chatReferences = state.chatReferences.filter(
        (r) => r.chatId !== chatId || ++seen !== index,
      );
    },
    /** A chat sent its message: its waiting references are used up. */
    chatReferencesCleared(state, action: PayloadAction<string>) {
      state.chatReferences = state.chatReferences.filter(
        (r) => r.chatId !== action.payload,
      );
    },
    chatAutoReplySet(state, action: PayloadAction<string | null>) {
      state.chatAutoReplyId = action.payload;
    },
    /** These files were re-written in storage: open editors reload them. */
    contentReplaced(state, action: PayloadAction<string[]>) {
      for (const id of action.payload) {
        state.contentRevision[id] = (state.contentRevision[id] ?? 0) + 1;
      }
    },
    trashToastSet(state, action: PayloadAction<UiState["trashToast"]>) {
      state.trashToast = action.payload;
    },
    trashOpenSet(state, action: PayloadAction<boolean>) {
      state.trashOpen = action.payload;
    },
    historyOpened(state, action: PayloadAction<string | null>) {
      state.historyFileId = action.payload;
    },
    shortcutsOpenSet(state, action: PayloadAction<boolean>) {
      state.shortcutsOpen = action.payload;
    },
    findOpened(state, action: PayloadAction<{ replace: boolean }>) {
      state.find = {
        open: true,
        // ⌘F on an open bar keeps the replace row the user opened.
        replace:
          action.payload.replace || (state.find.open && state.find.replace),
        seq: state.find.seq + 1,
        seed: null,
      };
    },
    /** Opens the bar seeded to jump to a match (see {@link FindSeed}). */
    findSeeded(state, action: PayloadAction<FindSeed>) {
      state.find = {
        open: true,
        replace: state.find.open && state.find.replace,
        seq: state.find.seq + 1,
        seed: action.payload,
      };
    },
    findSeedHandled(state) {
      state.find.seed = null;
    },
    /** Opens the Workspace hub at `section` (null closes it). */
    hubOpened(
      state,
      action: PayloadAction<
        HubSection | { section: HubSection; focus: string | null } | null
      >,
    ) {
      const p = action.payload;
      if (p === null) {
        state.hubSection = null;
        state.hubFocus = null;
      } else if (typeof p === "string") {
        state.hubSection = p;
        state.hubFocus = null;
      } else {
        state.hubSection = p.section;
        state.hubFocus = p.focus;
      }
    },
    bulkRenameRequested(state, action: PayloadAction<string[]>) {
      state.bulkRenameIds = action.payload;
    },
    moveRequested(state, action: PayloadAction<string[]>) {
      state.moveIds = action.payload;
    },
    tagEditRequested(state, action: PayloadAction<string[]>) {
      state.tagTargetIds = action.payload;
    },
    convertRequested(state, action: PayloadAction<ConvertRequest | null>) {
      state.convertRequest = action.payload;
    },
    findReplaceSet(state, action: PayloadAction<boolean>) {
      state.find.replace = action.payload;
    },
    findClosed(state) {
      state.find.open = false;
    },
    homeToggled(state) {
      state.homeOpen = !state.homeOpen;
      if (state.homeOpen) state.workbenchMode = "home";
    },
    homeSet(state, action: PayloadAction<boolean>) {
      state.homeOpen = action.payload;
      if (action.payload) state.workbenchMode = "home";
    },
    homeViewSet(state, action: PayloadAction<Partial<HomeViewPrefs>>) {
      state.homeView = { ...state.homeView, ...action.payload };
    },
    focusRequested(state, action: PayloadAction<string | null>) {
      state.focusRequestId = action.payload;
    },
    saveStateSet(
      state,
      action: PayloadAction<{ id: string; state: SaveState }>,
    ) {
      state.saveState[action.payload.id] = action.payload.state;
    },
  },
});

export const uiActions = uiSlice.actions;
export default uiSlice.reducer;
