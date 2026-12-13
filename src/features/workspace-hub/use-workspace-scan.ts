import * as React from "react";

import { scanWorkspace, type WorkspaceScan } from "@/lib/workspace-index";
import { useAppSelector } from "@/store";

/** Quiet time after a workspace change before scanning again. */
const RESCAN_MS = 400;

/**
 * The workspace scan (`@/lib/workspace-index`), kept fresh while `enabled`:
 * re-runs a moment after any file or folder changes. Null until the first
 * scan lands.
 */
export function useWorkspaceScan(enabled = true): WorkspaceScan | null {
  const nodes = useAppSelector((s) => s.fs.nodes);
  const [scan, setScan] = React.useState<WorkspaceScan | null>(null);
  React.useEffect(() => {
    if (!enabled) return;
    let live = true;
    const timer = setTimeout(
      () =>
        void scanWorkspace(nodes).then((next) => {
          if (live) setScan(next);
        }),
      scan ? RESCAN_MS : 0,
    );
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // `scan` only decides the first delay.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nodes, enabled]);
  return scan;
}
