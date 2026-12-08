import {
  IconArrowsSort,
  IconClipboardText,
  IconCopy,
  IconCursorText,
  IconDownload,
  IconExternalLink,
  IconFilePlus,
  IconFolderOpen,
  IconFolderPlus,
  IconFolderShare,
  IconHistory,
  IconListTree,
  IconPencil,
  IconTrash,
  IconUpload,
} from "@tabler/icons-react";

import * as React from "react";

import {
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuShortcut,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui/context-menu";
import { ConvertMenu } from "@/features/explorer/ConvertMenu";
import { MOD_KEY, useCopyText } from "@/features/explorer/copy-text";
import { convertTargetsOf } from "@/lib/convert-targets";
import { isVersioned, mimeOf } from "@/lib/file-types";
import { downloadFile, storage } from "@/lib/storage";
import { HOME_SORT_OPTIONS, type HomeSortKey } from "@/features/home/home-sort";
import { duplicateNode, revealInExplorer } from "@/store/actions";
import { type FsNode, fsActions, type NodeType } from "@/store/fs-slice";
import { useAppDispatch, useAppStore } from "@/store";
import { getPath } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";

/** What a Home card's menu needs from Home itself. */
export type HomeCardActions = {
  /** Open the file in its editor / step into the folder. */
  open: (node: FsNode, from?: HTMLElement) => void;
  /** Start naming a new item inside `folderId` (null = top level). */
  create: (folderId: string | null, type: NodeType) => void;
  /** Open the "Move to…" folder picker for the card. */
  move: (node: FsNode) => void;
  sort: HomeSortKey;
  onSort: (key: HomeSortKey) => void;
  /**
   * Alt+←/→ on a card: swap it with its neighbour (Folders view only;
   * absent where cards can't be reordered).
   */
  shift?: (node: FsNode, delta: -1 | 1) => void;
};

/**
 * Card commands shared by the right-click menu and the keyboard: rename,
 * delete, duplicate, copy path. Returns true when the key was handled.
 */
export function useCardKeys() {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const copy = useCopyText();
  return (e: React.KeyboardEvent, node: FsNode) => {
    const mod = e.metaKey || e.ctrlKey;
    const key = e.key.toLowerCase();
    if (e.key === "F2") {
      dispatch(fsActions.draftStarted({ mode: "rename", id: node.id }));
    } else if ((e.key === "Delete" || e.key === "Backspace") && !mod) {
      dispatch(uiActions.deleteRequested(node.id));
    } else if (mod && !e.shiftKey && key === "d") {
      void dispatch(duplicateNode(node.id));
    } else if (mod && e.shiftKey && key === "c") {
      void copy(getPath(store.getState().fs.nodes, node.id).join("/"), "path");
    } else return false;
    e.preventDefault();
    e.stopPropagation();
    return true;
  };
}

/**
 * Right-click (or ⋯) menu of a Home card: the explorer row's actions, with
 * "new" / "sort" acting on Home's grid instead of the tree.
 *
 * @param props.node - The card's file or folder.
 * @param props.actions - Home's open / create / sort hooks.
 * @param props.from - Element to zoom from when "Open" is picked.
 */
export function HomeCardMenu({
  node,
  actions,
  from,
}: {
  node: FsNode;
  actions: HomeCardActions;
  from: () => HTMLElement | null;
}) {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const copy = useCopyText();
  const isFile = node.type === "file";
  const folderId = isFile ? node.parentId : node.id;
  const convertTargets = isFile ? convertTargetsOf(node.name) : [];
  const path = () => getPath(store.getState().fs.nodes, node.id).join("/");
  // Actions that put a name field on screen wait until the menu is gone:
  // while it is open it keeps focus, and the field would lose it at once.
  const afterClose = React.useRef<(() => void) | null>(null);
  const later = (fn: () => void) => () => {
    afterClose.current = fn;
  };

  return (
    <ContextMenuContent
      data-testid={`home-card-menu-${node.id}`}
      onCloseAutoFocus={(e) => {
        e.preventDefault();
        const run = afterClose.current;
        afterClose.current = null;
        run?.();
      }}
    >
      <ContextMenuItem
        data-testid="home-card-menu-open-item"
        onSelect={() => actions.open(node, from() ?? undefined)}
      >
        {isFile ? <IconExternalLink /> : <IconFolderOpen />}
        {isFile ? "Open" : "Open folder"}
        <ContextMenuShortcut>Enter</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem
        data-testid="home-card-menu-reveal-item"
        onSelect={() => {
          dispatch(revealInExplorer(node.id));
          dispatch(uiActions.homeSet(false));
        }}
      >
        <IconListTree />
        Show in explorer
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem
        data-testid="home-card-menu-new-file-item"
        onSelect={later(() => actions.create(folderId, "file"))}
      >
        <IconFilePlus />
        New file {isFile ? "here" : "inside"}
      </ContextMenuItem>
      <ContextMenuItem
        data-testid="home-card-menu-new-folder-item"
        onSelect={later(() => actions.create(folderId, "folder"))}
      >
        <IconFolderPlus />
        New folder {isFile ? "here" : "inside"}
      </ContextMenuItem>
      <ContextMenuItem
        data-testid="home-card-menu-import-item"
        onSelect={() => dispatch(uiActions.importOpened(folderId))}
      >
        <IconUpload />
        Import files…
      </ContextMenuItem>
      <ContextMenuSub>
        <ContextMenuSubTrigger data-testid="home-card-menu-sort-trigger">
          <IconArrowsSort />
          Sort cards by
        </ContextMenuSubTrigger>
        <ContextMenuSubContent>
          {HOME_SORT_OPTIONS.map((option) => (
            <ContextMenuItem
              key={option.key}
              data-testid={`home-card-menu-sort-${option.key}-item`}
              onSelect={() => actions.onSort(option.key)}
            >
              {option.label}
              {option.key === actions.sort ? (
                <ContextMenuShortcut>✓</ContextMenuShortcut>
              ) : null}
            </ContextMenuItem>
          ))}
        </ContextMenuSubContent>
      </ContextMenuSub>
      <ContextMenuSeparator />
      <ContextMenuItem
        data-testid="home-card-menu-rename-item"
        onSelect={later(() =>
          dispatch(fsActions.draftStarted({ mode: "rename", id: node.id })),
        )}
      >
        <IconPencil />
        Rename
        <ContextMenuShortcut>F2</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem
        data-testid="home-card-menu-duplicate-item"
        onSelect={() => void dispatch(duplicateNode(node.id))}
      >
        <IconCopy />
        Duplicate
        <ContextMenuShortcut>{MOD_KEY}D</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem
        data-testid="home-card-menu-move-item"
        onSelect={later(() => actions.move(node))}
      >
        <IconFolderShare />
        Move to…
      </ContextMenuItem>
      <ContextMenuItem
        data-testid="home-card-menu-copy-name-item"
        onSelect={() => void copy(node.name, "name")}
      >
        <IconCursorText />
        Copy name
      </ContextMenuItem>
      <ContextMenuItem
        data-testid="home-card-menu-copy-path-item"
        onSelect={() => void copy(path(), "path")}
      >
        <IconClipboardText />
        Copy path
        <ContextMenuShortcut>{MOD_KEY}⇧C</ContextMenuShortcut>
      </ContextMenuItem>
      {isFile ? (
        <ContextMenuItem
          data-testid="home-card-menu-download-item"
          onSelect={async () => {
            const content = await storage.getContent(node.id);
            downloadFile(node.name, content ?? "", mimeOf(node.name));
          }}
        >
          <IconDownload />
          Download
        </ContextMenuItem>
      ) : null}
      {isFile && isVersioned(node.name) ? (
        <ContextMenuItem
          data-testid="home-card-menu-history-item"
          onSelect={() => dispatch(uiActions.historyOpened(node.id))}
        >
          <IconHistory />
          Version history…
        </ContextMenuItem>
      ) : null}
      {convertTargets.length ? (
        <ConvertMenu node={node} targets={convertTargets} />
      ) : null}
      <ContextMenuSeparator />
      <ContextMenuItem
        variant="destructive"
        data-testid="home-card-menu-delete-item"
        onSelect={() => dispatch(uiActions.deleteRequested(node.id))}
      >
        <IconTrash />
        Delete
        <ContextMenuShortcut>Del</ContextMenuShortcut>
      </ContextMenuItem>
    </ContextMenuContent>
  );
}
