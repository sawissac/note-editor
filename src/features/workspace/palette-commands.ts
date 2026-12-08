import {
  IconAlarm,
  IconBinaryTree,
  IconCopy,
  IconCopyPlus,
  IconDatabaseExport,
  IconDatabaseImport,
  IconDice5,
  IconDownload,
  IconFileExport,
  IconFilePlus,
  IconFoldDown,
  IconFoldUp,
  IconFocus2,
  IconHistory,
  IconKeyboard,
  IconFolderPlus,
  IconInfoHexagon,
  IconLayoutColumns,
  IconLayoutGrid,
  IconLayoutRows,
  IconLayoutSidebar,
  IconLink,
  IconListSearch,
  IconMaximize,
  IconMaximizeOff,
  IconMathFunction,
  IconMessageQuestion,
  IconPalette,
  IconPencil,
  IconRefresh,
  IconSquare,
  IconSquareX,
  IconTransform,
  IconTrash,
  IconUpload,
  IconWand,
  IconX,
} from "@tabler/icons-react";
import type * as React from "react";

import {
  collapseAll,
  downloadNode,
  duplicateNode,
  expandAll,
  exportWorkspace,
  openAppFile,
  revealInExplorer,
  startRename,
} from "@/store/actions";
import { getActiveThemeSource, setActiveTheme } from "@/lib/color-themes";
import { convertTargetsOf } from "@/lib/convert-targets";
import { APP_FILES, isVersioned } from "@/lib/file-types";
import type { AppDispatch, RootState } from "@/store";
import { fsActions, type NodeType } from "@/store/fs-slice";
import {
  getPath,
  getTargetFolderId,
  selectHasNodes,
  selectSidebarVisible,
} from "@/store/selectors";
import { tabsActions } from "@/store/tabs-slice";
import { uiActions } from "@/store/ui-slice";

/** Enters or leaves browser full screen for the whole app. */
function toggleFullScreen() {
  if (document.fullscreenElement) {
    void document.exitFullscreen().catch(() => undefined);
  } else {
    void document.documentElement.requestFullscreen().catch(() => undefined);
  }
}

export type PaletteCommand = {
  id: string;
  label: string;
  group: "File" | "Workspace" | "Tabs";
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  /** Extra words the filter matches, e.g. synonyms. */
  keywords?: string;
  /*
   * Key hints come from `@/lib/keymap`: a command whose id is a global
   * shortcut's id shows that shortcut's chord.
   */
} & (
  | { run: () => void; complete?: never }
  /** Fills the search box with this text instead of running (`:link `). */
  | { complete: string; run?: never }
);

/**
 * Everything the `:` mode of quick open can run, given the current state.
 * Commands about "this file" only appear while a tab is active.
 */
export function buildCommands(
  state: RootState,
  dispatch: AppDispatch,
): PaletteCommand[] {
  const { nodes, selectedId } = state.fs;
  const { activeId, openIds, split } = state.tabs;
  const active = activeId ? nodes[activeId] : undefined;
  const target = getTargetFolderId(nodes, selectedId);

  const startCreate = (nodeType: NodeType) => {
    dispatch(uiActions.sidebarSet(true));
    dispatch(
      fsActions.draftStarted({ mode: "create", nodeType, parentId: target }),
    );
  };

  const list: PaletteCommand[] = [
    {
      id: "new-file",
      label: "New file…",
      group: "Workspace",
      icon: IconFilePlus,
      keywords: "create add document",
      run: () => startCreate("file"),
    },
    {
      id: "new-folder",
      label: "New folder…",
      group: "Workspace",
      icon: IconFolderPlus,
      keywords: "create add directory",
      run: () => startCreate("folder"),
    },
    {
      id: "link",
      label: "Link files… (link source > target,target)",
      group: "Workspace",
      icon: IconWand,
      keywords: "generate sync convert keep in step json yaml toml env",
      complete: ":link ",
    },
    {
      id: "math",
      label: "Calculate… (math 1 + 1 > file.math)",
      group: "Workspace",
      icon: IconMathFunction,
      keywords: "calculator calc compute evaluate expression sum convert units",
      complete: ":math ",
    },
    {
      id: "timer",
      label: "Start a timer… (timer 25m focus)",
      group: "Workspace",
      icon: IconAlarm,
      keywords: "countdown pomodoro alarm stopwatch reminder minutes",
      complete: ":timer ",
    },
    {
      id: "random",
      label: "Pick at random… (random a, b, c)",
      group: "Workspace",
      icon: IconDice5,
      keywords: "dice roll coin flip choose draw lottery number shuffle",
      complete: ":random ",
    },
    {
      id: "ask",
      label: "Ask AI… (ask a question in a new chat)",
      group: "Workspace",
      icon: IconMessageQuestion,
      keywords: "chat gemini openrouter llm assistant question prompt",
      complete: ":ask ",
    },
    {
      id: "theme",
      label: "Switch app theme…",
      group: "Workspace",
      icon: IconPalette,
      keywords: "theme colors colours palette appearance dark light skin",
      complete: ":theme ",
    },
    {
      id: "import",
      label: "Import files from your computer…",
      group: "Workspace",
      icon: IconUpload,
      keywords: "upload open add",
      run: () => dispatch(uiActions.importOpened(target)),
    },
    {
      id: "export",
      label: "Export files as one PDF…",
      group: "Workspace",
      icon: IconFileExport,
      keywords: "print merge unified",
      run: () => dispatch(uiActions.unifiedExportSet(true)),
    },
    {
      id: "export-workspace",
      label: "Export workspace (all files and state) as one backup…",
      group: "Workspace",
      icon: IconDatabaseExport,
      keywords: "backup save download everything json data state",
      run: () => void dispatch(exportWorkspace()),
    },
    {
      id: "import-workspace",
      label: "Import workspace backup…",
      group: "Workspace",
      icon: IconDatabaseImport,
      keywords: "restore backup load json data state",
      run: () => dispatch(uiActions.workspaceImportSet(true)),
    },
    ...(selectHasNodes(state)
      ? [
          {
            id: "explorer-search",
            label: "Search files in the explorer",
            group: "Workspace" as const,
            icon: IconListSearch,
            keywords: "filter find sidebar tree name type cmd shift e",
            run: () => dispatch(uiActions.explorerSearchFocused()),
          },
        ]
      : []),
    {
      id: "toggle-home",
      label: state.ui.homeOpen ? "Leave Home" : "Home — every file at a glance",
      group: "Workspace",
      icon: IconLayoutGrid,
      keywords: "home overview grid snapshots thumbnails gallery dashboard",
      run: () => dispatch(uiActions.homeToggled()),
    },
    {
      id: "toggle-sidebar",
      label: selectSidebarVisible(state) ? "Hide sidebar" : "Show sidebar",
      group: "Workspace",
      icon: IconLayoutSidebar,
      keywords: "explorer toggle panel",
      run: () => dispatch(uiActions.sidebarToggled()),
    },
    ...(document.fullscreenEnabled
      ? [
          {
            id: "toggle-fullscreen",
            label: document.fullscreenElement
              ? "Exit full screen"
              : "Enter full screen",
            group: "Workspace" as const,
            icon: document.fullscreenElement ? IconMaximizeOff : IconMaximize,
            keywords: "fullscreen maximize window zen focus distraction free",
            run: toggleFullScreen,
          },
        ]
      : []),
    {
      id: "reload",
      label: "Reload browser",
      group: "Workspace",
      icon: IconRefresh,
      keywords: "refresh restart page window reload app f5",
      // Pending edits flush on `beforeunload`, so nothing is lost.
      run: () => window.location.reload(),
    },
    {
      id: "expand-all",
      label: "Expand all folders",
      group: "Workspace",
      icon: IconFoldDown,
      keywords: "explorer open tree",
      run: () => {
        dispatch(uiActions.sidebarSet(true));
        dispatch(expandAll());
      },
    },
    {
      id: "app-info",
      label: "Open app info (supported extensions)",
      group: "Workspace",
      icon: IconInfoHexagon,
      keywords: "app.info about extensions file types formats",
      run: () => dispatch(openAppFile(APP_FILES.info)),
    },
    {
      id: "open-trash",
      label: "Open Trash (restore deleted files)",
      group: "Workspace",
      icon: IconTrash,
      keywords: "deleted restore undo recycle bin",
      run: () => dispatch(uiActions.trashOpenSet(true)),
    },
    {
      id: "shortcuts",
      label: "Keyboard shortcuts",
      group: "Workspace",
      icon: IconKeyboard,
      keywords: "keys hotkeys cheat sheet keybindings help",
      run: () => dispatch(uiActions.shortcutsOpenSet(true)),
    },
    {
      id: "customize-shortcuts",
      label: "Customize keyboard shortcuts (app.keymap)",
      group: "Workspace",
      icon: IconKeyboard,
      keywords: "keymap rebind keybindings hotkeys",
      run: () => dispatch(openAppFile(APP_FILES.keymap)),
    },
    {
      id: "app-state",
      label: "Open app state (live store graph)",
      group: "Workspace",
      icon: IconBinaryTree,
      keywords: "app.state redux store debug tree d3",
      run: () => dispatch(openAppFile(APP_FILES.state)),
    },
    ...(getActiveThemeSource() !== null
      ? [
          {
            id: "default-theme",
            label: "Use default app theme",
            group: "Workspace" as const,
            icon: IconPalette,
            keywords: "theme colors colours reset restore palette sage",
            run: () => setActiveTheme(null),
          },
        ]
      : []),
    {
      id: "collapse-all",
      label: "Collapse all folders",
      group: "Workspace",
      icon: IconFoldUp,
      keywords: "explorer close tree",
      run: () => dispatch(collapseAll()),
    },
  ];

  if (active) {
    const path = getPath(nodes, active.id).join("/");
    list.unshift(
      {
        id: "reveal",
        label: `Reveal ${active.name} in explorer`,
        group: "File",
        icon: IconFocus2,
        keywords: "locate show find sidebar",
        run: () => dispatch(revealInExplorer(active.id)),
      },
      ...(isVersioned(active.name)
        ? [
            {
              id: "file-history",
              label: `Version history of ${active.name}…`,
              group: "File" as const,
              icon: IconHistory,
              keywords: "versions restore revert undo snapshots compare",
              run: () => dispatch(uiActions.historyOpened(active.id)),
            },
          ]
        : []),
      {
        id: "rename",
        label: `Rename ${active.name}…`,
        group: "File",
        icon: IconPencil,
        keywords: "move name",
        run: () => dispatch(startRename(active.id)),
      },
      {
        id: "duplicate",
        label: `Duplicate ${active.name}`,
        group: "File",
        icon: IconCopyPlus,
        keywords: "copy clone",
        run: () => void dispatch(duplicateNode(active.id)),
      },
      {
        id: "download",
        label: `Download ${active.name}`,
        group: "File",
        icon: IconDownload,
        keywords: "save export",
        run: () => void dispatch(downloadNode(active.id)),
      },
      ...(convertTargetsOf(active.name).length
        ? [
            {
              id: "convert",
              label: `Convert ${active.name} to…`,
              group: "File" as const,
              icon: IconTransform,
              keywords:
                "export save as format json yaml csv markdown pdf image",
              complete: ":convert ",
            },
          ]
        : []),
      {
        id: "copy-path",
        label: "Copy path of active file",
        group: "File",
        icon: IconLink,
        keywords: "clipboard location",
        run: () => void navigator.clipboard.writeText(path),
      },
      {
        id: "copy-name",
        label: "Copy name of active file",
        group: "File",
        icon: IconCopy,
        keywords: "clipboard filename",
        run: () => void navigator.clipboard.writeText(active.name),
      },
      {
        id: "delete",
        label: `Delete ${active.name}…`,
        group: "File",
        icon: IconTrash,
        keywords: "remove trash",
        run: () => dispatch(uiActions.deleteRequested(active.id)),
      },
      {
        id: "close-tab",
        label: "Close tab",
        group: "Tabs",
        icon: IconX,
        keywords: "editor",
        run: () => dispatch(tabsActions.closed(active.id)),
      },
    );
    if (openIds.length > 1) {
      list.push({
        id: "close-others",
        label: "Close other tabs",
        group: "Tabs",
        icon: IconSquareX,
        keywords: "editor",
        run: () => dispatch(tabsActions.closedOthers(active.id)),
      });
    }
  }
  if (split) {
    list.push(
      {
        id: "close-split",
        label: "Close split",
        group: "Tabs",
        icon: IconSquare,
        keywords: "editor unsplit single pane",
        run: () => dispatch(tabsActions.splitClosed()),
      },
      {
        id: "toggle-split-orientation",
        label:
          split.orientation === "row"
            ? "Split top and bottom"
            : "Split left and right",
        group: "Tabs",
        icon: split.orientation === "row" ? IconLayoutRows : IconLayoutColumns,
        keywords:
          "editor split orientation vertical horizontal stack side by side resplit",
        run: () => dispatch(tabsActions.splitOrientationToggled()),
      },
    );
  } else if (active && openIds.length > 1) {
    // Split with the most recent other tab (the one to the right, else left).
    const at = openIds.indexOf(active.id);
    const partner = openIds[at + 1] ?? openIds[at - 1];
    list.push({
      id: "split-editor",
      label: "Split editor",
      group: "Tabs",
      icon: IconLayoutColumns,
      keywords: "side by side pane compare",
      run: () =>
        dispatch(
          tabsActions.splitOpened({
            id: partner,
            side: "end",
            orientation: "row",
          }),
        ),
    });
  }
  if (openIds.length) {
    list.push({
      id: "close-all",
      label: "Close all tabs",
      group: "Tabs",
      icon: IconSquareX,
      keywords: "editor",
      run: () => dispatch(tabsActions.closedAll()),
    });
  }
  return list;
}
