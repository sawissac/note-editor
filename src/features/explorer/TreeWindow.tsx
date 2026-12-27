import {
  defaultRangeExtractor,
  type Range,
  useVirtualizer,
} from "@tanstack/react-virtual";
import * as React from "react";

import type { TreeRow } from "@/features/explorer/use-visible-rows";
import { useCoarsePointer } from "@/lib/use-media-query";
import { useAppSelector } from "@/store";

/** Above this many rows the tree draws only the ones near the viewport. */
export const WINDOW_FROM = 150;

/** `.tree-row`'s height with a mouse and on touch (`src/styles/explorer.css`). */
const ROW_HEIGHT = 26;
const TOUCH_ROW_HEIGHT = 36;

/** Rows drawn past each edge, so a fast scroll does not show gaps. */
const OVERSCAN = 12;

/** The row's React key, stable while the tree folds, sorts and filters. */
export function rowKey(row: TreeRow) {
  return row.kind === "node" ? row.node.id : "draft";
}

/**
 * The rows of a large tree: only those in view (plus a few around them) are
 * in the page, each placed at its height in the full list. Folding is
 * instant here; small trees animate it (see `Explorer`).
 *
 * Some rows stay in the page wherever the tree is scrolled, because removing
 * them would break something:
 * - the selected row: `aria-activedescendant` names it, and `Explorer`
 *   scrolls it into view by its element;
 * - the row being named (new item or rename): its field holds typed text;
 * - the row a drag started on: without it the browser never sends `dragend`.
 *
 * Must be a direct child of the element that scrolls.
 *
 * CSS: BEM block `tree-window` (`src/styles/explorer.css`).
 */
export function TreeWindow({
  rows,
  initialOffset,
  renderRow,
}: {
  rows: TreeRow[];
  /** Where the scroller stands when the tree starts being windowed. */
  initialOffset: () => number;
  renderRow: (row: TreeRow) => React.ReactNode;
}) {
  const listRef = React.useRef<HTMLDivElement>(null);
  const rowHeight = useCoarsePointer() ? TOUCH_ROW_HEIGHT : ROW_HEIGHT;
  const selectedId = useAppSelector((s) => s.fs.selectedId);
  const renamingId = useAppSelector((s) =>
    s.fs.draft?.mode === "rename" ? s.fs.draft.id : null,
  );
  const [dragId, setDragId] = React.useState<string | null>(null);

  const indexes = React.useMemo(
    () => new Map(rows.map((row, index) => [rowKey(row), index])),
    [rows],
  );
  const rangeExtractor = React.useCallback(
    (range: Range) => {
      const shown = new Set(defaultRangeExtractor(range));
      for (const key of ["draft", selectedId, renamingId, dragId]) {
        const index = key ? indexes.get(key) : undefined;
        if (index !== undefined) shown.add(index);
      }
      // In list order, so React never has to move a row in the page.
      return [...shown].sort((a, b) => a - b);
    },
    [indexes, selectedId, renamingId, dragId],
  );

  const virtualizer = useVirtualizer({
    count: rows.length,
    // Not a ref from the parent: that one is still empty when this
    // component's effects first run.
    getScrollElement: () => listRef.current?.parentElement ?? null,
    estimateSize: () => rowHeight,
    getItemKey: React.useCallback(
      (index: number) => rowKey(rows[index]),
      [rows],
    ),
    overscan: OVERSCAN,
    rangeExtractor,
    initialOffset,
    // Until the scroller is measured: draws rows on the very first render,
    // so the selected one exists when `Explorer` scrolls to it.
    initialRect: { width: 0, height: window.innerHeight },
  });

  // The rows are all one height, so a new height (a touch screen was
  // plugged in) only needs the cached one dropped.
  React.useLayoutEffect(() => virtualizer.measure(), [virtualizer, rowHeight]);

  return (
    <div
      ref={listRef}
      role="presentation"
      className="tree-window"
      style={{ height: virtualizer.getTotalSize() }}
      onDragEndCapture={() => setDragId(null)}
    >
      {virtualizer.getVirtualItems().map((item) => (
        <div
          key={item.key}
          role="presentation"
          className="tree-window__row"
          style={{ top: item.start }}
          onDragStartCapture={() => setDragId(String(item.key))}
        >
          {renderRow(rows[item.index])}
        </div>
      ))}
    </div>
  );
}
