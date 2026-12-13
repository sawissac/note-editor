import { IconCheck, IconLayoutGrid } from "@tabler/icons-react";
import * as React from "react";

import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FolderIcon } from "@/lib/file-icons";
import { moveNodes } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import type { FsNode } from "@/store/fs-slice";
import { selectChildrenMap } from "@/store/selectors";

/** One place the item can go: the top level (`id` null) or a folder. */
type Place = {
  id: string | null;
  name: string;
  /** Full path, what the filter matches ("" for the root). */
  path: string;
  /** Path of the folder it sits in ("" at the top). */
  parentPath: string;
  depth: number;
};

/**
 * "Move to…" for a Home card or an explorer selection: every folder in the workspace as an indented
 * tree, with a filter on top. A click (or Enter) on a folder moves the file
 * or folder there and closes the dialog. The item's own folder is shown but
 * can't be picked (for several items: when they all share it); a folder
 * can't go into itself or anything inside it, so those are left out.
 *
 * Uses BEM block `move-dialog` (`src/styles/move-dialog.css`).
 *
 * @param props.node - Item to move; undefined = closed (unless `nodes`).
 * @param props.nodes - Several items to move at once; wins over `node`.
 * @param props.onClose - The dialog closed (moved, cancelled or Esc).
 *
 * Test ids: `move-dialog`, `move-dialog-search-input`,
 * `move-dialog-folder-item-<id|root>`.
 */
export function MoveDialog({
  node,
  nodes,
  onClose,
}: {
  node: FsNode | undefined;
  nodes?: FsNode[];
  onClose: () => void;
}) {
  const items = React.useMemo(
    () => (nodes?.length ? nodes : node ? [node] : []),
    [nodes, node],
  );
  const itemKey = items.map((n) => n.id).join(",");
  const first = items[0];
  // The folder every item sits in, if they share one.
  const sharedParent = items.every((n) => n.parentId === first?.parentId)
    ? (first?.parentId ?? null)
    : undefined;
  const dispatch = useAppDispatch();
  const children = useAppSelector(selectChildrenMap);
  const inputRef = React.useRef<HTMLInputElement>(null);
  // While filtering, rows drop their indent and say where they live.
  const [query, setQuery] = React.useState("");
  const [queryFor, setQueryFor] = React.useState(itemKey);
  if (queryFor !== itemKey) {
    setQueryFor(itemKey);
    setQuery("");
  }
  const filtering = query.trim() !== "";

  const places = React.useMemo<Place[]>(() => {
    if (!items.length) return [];
    const moving = new Set(items.map((n) => n.id));
    const out: Place[] = [
      { id: null, name: "Top level", path: "", parentPath: "", depth: 0 },
    ];
    const walk = (parent: string, path: string, depth: number) => {
      for (const child of children.get(parent) ?? []) {
        // A folder can't go into itself or its own subfolders.
        if (child.type !== "folder" || moving.has(child.id)) continue;
        const here = path ? `${path}/${child.name}` : child.name;
        out.push({
          id: child.id,
          name: child.name,
          path: here,
          parentPath: path,
          depth,
        });
        walk(child.id, here, depth + 1);
      }
    };
    walk("", "", 1);
    return out;
  }, [items, children]);

  const pick = (place: Place) => {
    if (!items.length || place.id === sharedParent) return;
    dispatch(
      moveNodes(
        items.map((n) => n.id),
        place.id,
      ),
    );
    onClose();
  };

  return (
    <Dialog
      open={items.length > 0}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        className="move-dialog"
        data-testid="move-dialog"
        // Start in the filter (Radix would pick the close X): type to
        // narrow, arrows + Enter to pick.
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          inputRef.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle className="move-dialog__title">
            {items.length > 1
              ? `Move ${items.length} items`
              : `Move “${first?.name ?? ""}”`}
          </DialogTitle>
          <DialogDescription className="move-dialog__description">
            Click the folder to move it to.
          </DialogDescription>
        </DialogHeader>
        <Command className="move-dialog__command">
          <CommandInput
            ref={inputRef}
            value={query}
            onValueChange={setQuery}
            placeholder="Find a folder"
            data-testid="move-dialog-search-input"
          />
          <CommandList className="move-dialog__list">
            <CommandEmpty>No folder matches.</CommandEmpty>
            {places.map((place) => {
              const current = place.id === sharedParent;
              return (
                <CommandItem
                  key={place.id ?? "root"}
                  // Paths are unique; the root has none, so it gets a name.
                  value={place.path || "Top level"}
                  disabled={current}
                  onSelect={() => pick(place)}
                  title={place.path || "Top level"}
                  className="move-dialog__item"
                  data-testid={`move-dialog-folder-item-${place.id ?? "root"}`}
                >
                  <span
                    aria-hidden
                    className="move-dialog__indent"
                    style={
                      {
                        "--depth": filtering ? 0 : place.depth,
                      } as React.CSSProperties
                    }
                  />
                  {place.id ? (
                    <FolderIcon open={false} />
                  ) : (
                    <IconLayoutGrid
                      aria-hidden
                      className="move-dialog__root-icon"
                    />
                  )}
                  <span className="move-dialog__name">{place.name}</span>
                  {filtering && place.parentPath ? (
                    <span className="move-dialog__where">
                      in {place.parentPath.replaceAll("/", " / ")}
                    </span>
                  ) : null}
                  {current ? (
                    <span className="move-dialog__current">
                      <IconCheck
                        aria-hidden
                        className="move-dialog__current-icon"
                      />
                      Here now
                    </span>
                  ) : null}
                </CommandItem>
              );
            })}
          </CommandList>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
