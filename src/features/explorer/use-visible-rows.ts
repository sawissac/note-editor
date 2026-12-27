import * as React from "react";

import { type FsNode } from "@/store/fs-slice";
import { useAppSelector } from "@/store";
import { selectTreeChildrenMap } from "@/store/selectors";
import type { TreeFilter } from "@/features/explorer/tree-filter";

export type TreeRow =
  | {
      kind: "node";
      node: FsNode;
      depth: number;
      /** A folder drawn open (always false for files). */
      open: boolean;
      /**
       * The folder's open state belongs to the filter, not the saved expand
       * state: it is the way to a match and opens by itself while filtering.
       */
      filterOpen: boolean;
      /** Name characters to highlight; set on a filter match. */
      match?: number[];
      /** Place among the rows of its folder, from 1, and how many there are. */
      position: number;
      siblings: number;
    }
  | { kind: "draft"; parentId: string | null; depth: number };

/**
 * Flattens the tree into the rows currently on screen, honouring which
 * folders are expanded, and splices in the inline "new item" row when a
 * create draft is active. Keyboard navigation walks this same list.
 *
 * With a `filter`, only matches and the folders leading to them are drawn;
 * those folders stand open unless collapsed while filtering
 * (`filterCollapsed`). Inside a folder that matched by name, every child
 * shows again, so a matched folder can be browsed like any other.
 */
export function useVisibleRows(
  filter: TreeFilter | null = null,
  filterCollapsed: ReadonlySet<string> = EMPTY,
) {
  const childrenMap = useAppSelector(selectTreeChildrenMap);
  const expanded = useAppSelector((s) => s.fs.expanded);
  const draft = useAppSelector((s) => s.fs.draft);

  return React.useMemo(() => {
    const rows: TreeRow[] = [];
    const createIn =
      draft?.mode === "create" ? (draft.parentId ?? "") : undefined;
    const afterId = draft?.mode === "create" ? draft.afterId : undefined;

    const walk = (parentKey: string, depth: number, filtered: boolean) => {
      const all = childrenMap.get(parentKey) ?? [];
      const children =
        filtered && filter ? all.filter((n) => filter.visible.has(n.id)) : all;
      const draftHere = createIn === parentKey;
      // Below the selected sibling (and its open subtree), else on top.
      const below =
        draftHere && afterId && children.some((n) => n.id === afterId)
          ? afterId
          : undefined;
      const draftRow = {
        kind: "draft",
        parentId: parentKey || null,
        depth,
      } as const;
      if (draftHere && !below) rows.push(draftRow);
      for (const [index, node] of children.entries()) {
        const isFolder = node.type === "folder";
        const filterOpen = Boolean(filtered && filter?.ancestors.has(node.id));
        const open =
          isFolder &&
          (filterOpen
            ? !filterCollapsed.has(node.id)
            : Boolean(expanded[node.id]));
        rows.push({
          kind: "node",
          node,
          depth,
          open,
          filterOpen,
          match: filtered ? filter?.matches.get(node.id) : undefined,
          position: index + 1,
          siblings: children.length,
        });
        if (open) {
          // A folder that matched by name shows all of its contents.
          walk(node.id, depth + 1, filtered && !filter?.matches.has(node.id));
        }
        if (node.id === below) rows.push(draftRow);
      }
    };
    walk("", 0, filter !== null);
    return rows;
  }, [childrenMap, expanded, draft, filter, filterCollapsed]);
}

const EMPTY: ReadonlySet<string> = new Set();
