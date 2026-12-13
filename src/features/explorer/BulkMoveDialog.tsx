import * as React from "react";

import { MoveDialog } from "@/features/home/MoveDialog";
import { useAppDispatch, useAppSelector } from "@/store";
import type { FsNode } from "@/store/fs-slice";
import { uiActions } from "@/store/ui-slice";

/**
 * "Move to…" for the explorer's selection: the shared folder picker
 * ({@link MoveDialog}) over every row in `ui.moveIds`. Closing (moved,
 * cancelled or Esc) empties the list.
 *
 * Test ids and CSS: those of `MoveDialog` (`move-dialog*`).
 */
export function BulkMoveDialog() {
  const dispatch = useAppDispatch();
  const ids = useAppSelector((s) => s.ui.moveIds);
  const all = useAppSelector((s) => s.fs.nodes);
  const nodes = React.useMemo(
    () => ids.flatMap((id): FsNode[] => (all[id] ? [all[id]] : [])),
    [ids, all],
  );
  return (
    <MoveDialog
      node={undefined}
      nodes={nodes}
      onClose={() => dispatch(uiActions.moveRequested([]))}
    />
  );
}
