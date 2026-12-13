import {
  IconFileZip,
  IconFolderSymlink,
  IconPencil,
  IconTag,
  IconTrash,
} from "@tabler/icons-react";
import type * as React from "react";

import {
  ContextMenuCheckboxItem,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui/context-menu";
import { TagDot } from "@/components/tag-chip";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { exportNodesZip } from "@/store/bulk-actions";
import { convertTargetsOf } from "@/lib/convert-targets";
import { useAppDispatch, useAppSelector } from "@/store";
import type { FsNode } from "@/store/fs-slice";
import { metaActions } from "@/store/meta-slice";
import { uiActions } from "@/store/ui-slice";

/**
 * Files among `ids` that can all be converted to at least one common
 * format, or [] when there is no such format (or no file).
 */
export function convertibleFiles(
  nodes: Record<string, FsNode>,
  ids: readonly string[],
): string[] {
  const files = ids.filter((id) => nodes[id]?.type === "file");
  if (!files.length) return [];
  let common: Set<string> | undefined;
  for (const id of files) {
    const own = new Set<string>(
      convertTargetsOf(nodes[id].name).map((t) => t.id),
    );
    const prev: Set<string> = common ?? own;
    common = new Set([...prev].filter((t) => own.has(t)));
    if (!common.size) return [];
  }
  return files;
}

/**
 * "Tags" submenu of an explorer row's context menu, for one row or the
 * whole selection: each tag as a checkbox — checked when every row carries
 * it — that adds it to (or takes it off) all of them, then "Edit tags…"
 * (the tag dialog, where new tags are made).
 *
 * Test ids: `node-menu-tags-trigger`, `node-menu-tag-<id>-item`,
 * `node-menu-edit-tags-item`.
 *
 * @param props.ids - The rows the tags apply to.
 */
export function TagsSubmenu({ ids }: { ids: string[] }) {
  const dispatch = useAppDispatch();
  const tags = useAppSelector((s) => s.meta.tags);
  const fileTags = useAppSelector((s) => s.meta.fileTags);
  const list = Object.values(tags).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <ContextMenuSub>
      <ContextMenuSubTrigger data-testid="node-menu-tags-trigger">
        <IconTag />
        Tags
      </ContextMenuSubTrigger>
      <ContextMenuSubContent>
        {list.map((tag) => {
          const count = ids.filter((id) =>
            fileTags[id]?.includes(tag.id),
          ).length;
          const all = count === ids.length;
          return (
            <ContextMenuCheckboxItem
              key={tag.id}
              checked={all ? true : count ? "indeterminate" : false}
              data-testid={`node-menu-tag-${tag.id}-item`}
              // Stay open: several tags are often set in one visit.
              onSelect={(e) => {
                e.preventDefault();
                dispatch(
                  metaActions.tagAssigned({
                    nodeIds: ids,
                    tagId: tag.id,
                    on: !all,
                  }),
                );
              }}
            >
              <TagDot tag={tag} />
              {tag.name}
            </ContextMenuCheckboxItem>
          );
        })}
        {list.length ? <ContextMenuSeparator /> : null}
        <ContextMenuItem
          data-testid="node-menu-edit-tags-item"
          onSelect={() => dispatch(uiActions.tagEditRequested(ids))}
        >
          <IconTag />
          {list.length ? "Edit tags…" : "Add a tag…"}
        </ContextMenuItem>
      </ContextMenuSubContent>
    </ContextMenuSub>
  );
}

/**
 * The explorer footer's quick actions while several rows are selected:
 * move, rename, tag, export as .zip, delete — icon buttons with tooltips.
 *
 * Test ids: `selection-actions` (root), `selection-actions-move-button`,
 * `-rename-button`, `-tags-button`, `-zip-button`, `-delete-button`.
 *
 * CSS: BEM block `selection-actions` (`src/styles/explorer.css`).
 */
export function SelectionActions() {
  const dispatch = useAppDispatch();
  const ids = useAppSelector((s) => s.fs.selectedIds);
  const actions: {
    key: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    danger?: boolean;
    run: () => void;
  }[] = [
    {
      key: "move",
      label: "Move to…",
      icon: IconFolderSymlink,
      run: () => dispatch(uiActions.moveRequested(ids)),
    },
    {
      key: "rename",
      label: "Rename…",
      icon: IconPencil,
      run: () => dispatch(uiActions.bulkRenameRequested(ids)),
    },
    {
      key: "tags",
      label: "Tags…",
      icon: IconTag,
      run: () => dispatch(uiActions.tagEditRequested(ids)),
    },
    {
      key: "zip",
      label: "Export as .zip",
      icon: IconFileZip,
      run: () => void dispatch(exportNodesZip(ids)),
    },
    {
      key: "delete",
      label: "Delete",
      icon: IconTrash,
      danger: true,
      run: () => dispatch(uiActions.deleteRequested(ids)),
    },
  ];
  return (
    <span
      className="selection-actions"
      role="toolbar"
      aria-label="Selection actions"
      data-testid="selection-actions"
    >
      {actions.map(({ key, label, icon: Icon, danger, run }) => (
        <Tooltip key={key}>
          <TooltipTrigger asChild>
            <button
              type="button"
              aria-label={`${label} (${ids.length} items)`}
              data-testid={`selection-actions-${key}-button`}
              className={cn(
                "selection-actions__button",
                danger && "selection-actions__button--danger",
              )}
              onClick={run}
            >
              <Icon className="selection-actions__icon" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="top">{label}</TooltipContent>
        </Tooltip>
      ))}
    </span>
  );
}
