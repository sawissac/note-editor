import {
  IconClipboardText,
  IconCopy,
  IconCursorText,
  IconExternalLink,
  IconDownload,
  IconFileZip,
  IconFolderSymlink,
  IconTemplate,
  IconTransform,
  IconFilePlus,
  IconFoldDown,
  IconFoldUp,
  IconFolderPlus,
  IconPencil,
  IconArrowsSort,
  IconSelect,
  IconTrash,
  IconUpload,
} from "@tabler/icons-react";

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
import {
  convertibleFiles,
  TagsSubmenu,
} from "@/features/explorer/selection-actions";
import { exportNodesZip } from "@/store/bulk-actions";
import { convertTargetsOf } from "@/lib/convert-targets";
import { mimeOf } from "@/lib/file-types";
import { downloadFile, storage } from "@/lib/storage";
import {
  collapseAll,
  duplicateNode,
  expandAll,
  openFile,
  SORT_OPTIONS,
  sortChildren,
} from "@/store/actions";
import { type FsNode, fsActions } from "@/store/fs-slice";
import { useAppDispatch, useAppSelector, useAppStore } from "@/store";
import { getPath } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";
import { MOD_KEY, useCopyText } from "@/features/explorer/copy-text";

/** Actions for one explorer row, shown on right-click or the row's ⋯ button. */
export function NodeMenu({ node }: { node: FsNode }) {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const copy = useCopyText();
  const folderId = node.type === "folder" ? node.id : node.parentId;
  const selectedIds = useAppSelector((s) => s.fs.selectedIds);
  const pathOf = (id: string) =>
    getPath(store.getState().fs.nodes, id).join("/");
  const convertTargets =
    node.type === "file" ? convertTargetsOf(node.name) : [];

  // Right-click inside a multi-selection acts on the whole selection.
  if (selectedIds.length > 1 && selectedIds.includes(node.id)) {
    const count = selectedIds.length;
    const convertible = convertibleFiles(
      store.getState().fs.nodes,
      selectedIds,
    );
    return (
      <ContextMenuContent
        data-testid={`node-menu-${node.id}`}
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <ContextMenuItem
          data-testid="node-menu-clear-selection-item"
          onSelect={() => dispatch(fsActions.selected(node.id))}
        >
          <IconSelect />
          Select only “{node.name}”
          <ContextMenuShortcut>Esc</ContextMenuShortcut>
        </ContextMenuItem>
        <ContextMenuItem
          data-testid="node-menu-copy-paths-item"
          onSelect={() =>
            void copy(selectedIds.map(pathOf).join("\n"), `${count} paths`)
          }
        >
          <IconClipboardText />
          Copy {count} paths
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem
          data-testid="node-menu-move-selection-item"
          onSelect={() => dispatch(uiActions.moveRequested(selectedIds))}
        >
          <IconFolderSymlink />
          Move {count} items to…
        </ContextMenuItem>
        <ContextMenuItem
          data-testid="node-menu-rename-selection-item"
          onSelect={() => dispatch(uiActions.bulkRenameRequested(selectedIds))}
        >
          <IconPencil />
          Rename {count} items…
        </ContextMenuItem>
        <TagsSubmenu ids={selectedIds} />
        <ContextMenuItem
          data-testid="node-menu-zip-selection-item"
          onSelect={() => void dispatch(exportNodesZip(selectedIds))}
        >
          <IconFileZip />
          Export as .zip
        </ContextMenuItem>
        {convertible.length ? (
          <ContextMenuItem
            data-testid="node-menu-convert-selection-item"
            onSelect={() =>
              dispatch(uiActions.convertRequested({ ids: convertible }))
            }
          >
            <IconTransform />
            Convert {convertible.length} file
            {convertible.length === 1 ? "" : "s"} to…
          </ContextMenuItem>
        ) : null}
        <ContextMenuSeparator />
        <ContextMenuItem
          variant="destructive"
          data-testid="node-menu-delete-selection-item"
          onSelect={() => dispatch(uiActions.deleteRequested(selectedIds))}
        >
          <IconTrash />
          Delete {count} items
          <ContextMenuShortcut>Del</ContextMenuShortcut>
        </ContextMenuItem>
      </ContextMenuContent>
    );
  }

  return (
    <ContextMenuContent
      data-testid={`node-menu-${node.id}`}
      onCloseAutoFocus={(e) => e.preventDefault()}
    >
      {node.type === "file" ? (
        <ContextMenuItem onSelect={() => dispatch(openFile(node.id))}>
          <IconExternalLink />
          Open
          <ContextMenuShortcut>Space</ContextMenuShortcut>
        </ContextMenuItem>
      ) : null}
      <ContextMenuItem
        onSelect={() =>
          dispatch(
            fsActions.draftStarted({
              mode: "create",
              nodeType: "file",
              parentId: folderId,
              afterId: node.type === "file" ? node.id : undefined,
            }),
          )
        }
      >
        <IconFilePlus />
        New file{node.type === "file" ? " here" : ""}
      </ContextMenuItem>
      <ContextMenuItem
        onSelect={() =>
          dispatch(
            fsActions.draftStarted({
              mode: "create",
              nodeType: "folder",
              parentId: folderId,
              afterId: node.type === "file" ? node.id : undefined,
            }),
          )
        }
      >
        <IconFolderPlus />
        New folder{node.type === "file" ? " here" : ""}
      </ContextMenuItem>
      <ContextMenuItem
        onSelect={() => dispatch(uiActions.importOpened(folderId))}
      >
        <IconUpload />
        Import files…
      </ContextMenuItem>
      {node.type === "folder" ? (
        <>
          <ContextMenuSeparator />
          <ContextMenuItem
            onSelect={() => {
              dispatch(expandAll(node.id));
              dispatch(fsActions.selected(node.id));
            }}
          >
            <IconFoldDown />
            Expand all inside
            <ContextMenuShortcut>*</ContextMenuShortcut>
          </ContextMenuItem>
          <ContextMenuItem onSelect={() => dispatch(collapseAll(node.id))}>
            <IconFoldUp />
            Collapse all inside
          </ContextMenuItem>
        </>
      ) : null}
      <ContextMenuSub>
        <ContextMenuSubTrigger data-testid="node-menu-sort-trigger">
          <IconArrowsSort />
          {node.type === "folder" ? "Sort contents by" : "Sort folder by"}
        </ContextMenuSubTrigger>
        <ContextMenuSubContent>
          {SORT_OPTIONS.map((option) => (
            <ContextMenuItem
              key={option.key}
              data-testid={`node-menu-sort-${option.key}-item`}
              onSelect={() => dispatch(sortChildren(folderId, option.key))}
            >
              {option.label}
            </ContextMenuItem>
          ))}
        </ContextMenuSubContent>
      </ContextMenuSub>
      <ContextMenuSeparator />
      <ContextMenuItem
        onSelect={() =>
          dispatch(fsActions.draftStarted({ mode: "rename", id: node.id }))
        }
      >
        <IconPencil />
        Rename
        <ContextMenuShortcut>Enter</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => void dispatch(duplicateNode(node.id))}>
        <IconCopy />
        Duplicate
        <ContextMenuShortcut>{MOD_KEY}D</ContextMenuShortcut>
      </ContextMenuItem>
      <ContextMenuItem
        data-testid="node-menu-move-item"
        onSelect={() => dispatch(uiActions.moveRequested([node.id]))}
      >
        <IconFolderSymlink />
        Move to…
      </ContextMenuItem>
      <TagsSubmenu ids={[node.id]} />
      {node.type === "file" ? (
        <ContextMenuItem
          data-testid="node-menu-save-template-item"
          onSelect={() =>
            dispatch(
              uiActions.hubOpened({ section: "templates", focus: node.id }),
            )
          }
        >
          <IconTemplate />
          Save as template…
        </ContextMenuItem>
      ) : null}
      <ContextMenuItem
        data-testid="node-menu-copy-name-item"
        onSelect={() => void copy(node.name, "name")}
      >
        <IconCursorText />
        Copy name
      </ContextMenuItem>
      <ContextMenuItem
        data-testid="node-menu-copy-path-item"
        onSelect={() => void copy(pathOf(node.id), "path")}
      >
        <IconClipboardText />
        Copy path
        <ContextMenuShortcut>{MOD_KEY}⇧C</ContextMenuShortcut>
      </ContextMenuItem>
      {node.type === "file" ? (
        <ContextMenuItem
          onSelect={async () => {
            const content = await storage.getContent(node.id);
            downloadFile(node.name, content ?? "", mimeOf(node.name));
          }}
        >
          <IconDownload />
          Download
        </ContextMenuItem>
      ) : null}
      {convertTargets.length ? (
        <ConvertMenu node={node} targets={convertTargets} />
      ) : null}
      <ContextMenuSeparator />
      <ContextMenuItem
        variant="destructive"
        onSelect={() => dispatch(uiActions.deleteRequested(node.id))}
      >
        <IconTrash />
        Delete
        <ContextMenuShortcut>Del</ContextMenuShortcut>
      </ContextMenuItem>
    </ContextMenuContent>
  );
}
