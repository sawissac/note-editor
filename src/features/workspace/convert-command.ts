import * as React from "react";

import { type ConvertTarget, convertedName } from "@/lib/convert-targets";
import type { ConvertCheck, ConvertInput } from "@/lib/data-convert";
import { type FileContent, storage } from "@/lib/storage";
import { type AppThunk, type RootState, useAppStore } from "@/store";
import { createSiblingFile } from "@/store/actions";
import type { FsNode } from "@/store/fs-slice";
import { getPath } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";

/**
 * "Convert to" outside the explorer menu: the `:convert` command of quick
 * open converts the active file, and `ConvertMenu` shares the same steps.
 *
 *     :convert        → every format the active file converts to
 *     :convert yaml   → only the targets that match
 */

export type ConvertCommand = {
  /** Filter typed after `convert`. */
  term: string;
};

/** `convert yaml` → its filter; null when it is not `convert …`. */
export function parseConvertCommand(term: string): ConvertCommand | null {
  const match = /^convert(?:\s+([\s\S]*))?$/i.exec(term);
  return match ? { term: (match[1] ?? "").trim() } : null;
}

/** What the converters read for `node`: its stored content and its path. */
export async function readConvertInput(
  getState: () => RootState,
  node: FsNode,
): Promise<ConvertInput> {
  return {
    id: node.id,
    name: node.name,
    content: await storage.getContent(node.id),
    path: getPath(getState().fs.nodes, node.id).join(" / "),
    pathOf: (id) => {
      const all = getState().fs.nodes;
      return all[id] ? getPath(all, id).join("/") : undefined;
    },
  };
}

/** How one conversion ended: the copy's id, or why it failed. */
export type ConvertOutcome =
  { ok: true; id: string } | { ok: false; message: string };

/**
 * Converts the file `nodeId` to `target` and adds the copy next to it
 * (opened unless `open` is false); the source is never changed. `ready` is
 * output a check already made. A failure lands in the explorer footer
 * notice unless `notice` is false (the convert dialog shows its own).
 */
export function convertNode(
  nodeId: string,
  target: ConvertTarget,
  ready?: FileContent,
  { open = true, notice = true }: { open?: boolean; notice?: boolean } = {},
): AppThunk<Promise<ConvertOutcome>> {
  return async (dispatch, getState) => {
    const node = getState().fs.nodes[nodeId];
    if (!node) return { ok: false, message: "The file is gone." };
    try {
      const output = ready ?? (await convertOutput(getState, node, target));
      const copy = await dispatch(
        createSiblingFile(
          node.id,
          convertedName(node.name, target.id),
          output,
          { open },
        ),
      );
      if (notice) dispatch(uiActions.explorerNoticeSet(null));
      return copy
        ? { ok: true, id: copy.id }
        : { ok: false, message: "The file is gone." };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      if (notice) {
        dispatch(
          uiActions.explorerNoticeSet(
            `Could not convert ${node.name} to ${target.label}: ${reason}`,
          ),
        );
      }
      return { ok: false, message: reason };
    }
  };
}

/** Runs the conversion of `node` to `target` (loads the converters). */
export async function convertOutput(
  getState: () => RootState,
  node: FsNode,
  target: ConvertTarget,
): Promise<FileContent> {
  const [{ convertFile }, input] = await Promise.all([
    import("@/lib/data-convert"),
    readConvertInput(getState, node),
  ]);
  return convertFile(input, target.id);
}

/**
 * Readiness of each of `node`'s targets (see `checkTargets`), loaded while
 * `enabled`; null until known. Quick text conversions are run here, so a
 * target that cannot hold the data shows its reason before it is picked.
 */
export function useConvertChecks(
  node: FsNode | undefined,
  targets: ConvertTarget[],
  enabled: boolean,
): Record<string, ConvertCheck> | null {
  const store = useAppStore();
  const [result, setResult] = React.useState<{
    key: string;
    checks: Record<string, ConvertCheck>;
  } | null>(null);
  const key = node ? `${node.id}@${node.updatedAt}` : "";
  const targetsRef = React.useRef(targets);
  targetsRef.current = targets;

  React.useEffect(() => {
    if (!enabled || !node) return;
    let live = true;
    void (async () => {
      const [{ checkTargets }, input] = await Promise.all([
        import("@/lib/data-convert"),
        readConvertInput(store.getState, node),
      ]);
      const checks = await checkTargets(input, targetsRef.current);
      if (live) setResult({ key, checks });
    })();
    return () => {
      live = false;
    };
    // `key` covers the node; targets follow from its name.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, key, store]);

  return result?.key === key ? result.checks : null;
}
