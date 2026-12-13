import { Fragment, useState } from "react";
import { IconTransform } from "@tabler/icons-react";

import {
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui/context-menu";
import { readConvertInput } from "@/features/workspace/convert-command";
import type { ConvertTarget } from "@/lib/convert-targets";
import type { ConvertCheck } from "@/lib/data-convert";
import type { FsNode } from "@/store/fs-slice";
import { useAppDispatch, useAppStore } from "@/store";
import { uiActions } from "@/store/ui-slice";

/**
 * "Convert to" submenu for any file with conversions (data files, CSV,
 * Word, Excel, Markdown, images, diagrams, …). Opening it reads the file and
 * checks every target: quick text conversions run right away, so a target
 * that cannot hold the data (TOML from a top-level list, say) shows
 * disabled with the reason listed under the targets. Picking a target
 * opens the convert preview (`ConvertDialog`), which shows the output and
 * what may change before the copy is added next to the file; the source is
 * never changed.
 *
 * @param node - The file row the menu belongs to.
 * @param targets - What the file converts to (`convertTargetsOf`).
 */
export function ConvertMenu({
  node,
  targets,
}: {
  node: FsNode;
  targets: ConvertTarget[];
}) {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const [checks, setChecks] = useState<Record<string, ConvertCheck> | null>(
    null,
  );
  const problems = [
    ...new Set(
      targets.flatMap((t) => {
        const c = checks?.[t.id];
        return c && !c.ok ? [c.message] : [];
      }),
    ),
  ];

  const load = async () => {
    setChecks(null);
    const [{ checkTargets }, input] = await Promise.all([
      import("@/lib/data-convert"),
      readConvertInput(store.getState, node),
    ]);
    setChecks(await checkTargets(input, targets));
  };

  // Picking a target opens the preview: what the copy will hold and what
  // the conversion may drop, before anything is written.
  const run = (target: ConvertTarget, check: ConvertCheck) => {
    if (!check.ok) return;
    dispatch(
      uiActions.convertRequested({ ids: [node.id], targetId: target.id }),
    );
  };

  return (
    <ContextMenuSub
      onOpenChange={(open) => {
        if (open) void load();
      }}
    >
      <ContextMenuSubTrigger data-testid={`node-menu-convert-${node.id}`}>
        <IconTransform />
        Convert to
      </ContextMenuSubTrigger>
      <ContextMenuSubContent>
        {targets.map((target, i) => {
          const check = checks?.[target.id];
          return (
            <Fragment key={target.id}>
              {i > 0 && targets[i - 1].group !== target.group ? (
                <ContextMenuSeparator />
              ) : null}
              <ContextMenuItem
                data-testid={`node-menu-convert-${target.id}-item`}
                disabled={!check?.ok}
                onSelect={() => {
                  if (check) run(target, check);
                }}
              >
                {target.label}…
              </ContextMenuItem>
            </Fragment>
          );
        })}
        {problems.length ? (
          <>
            <ContextMenuSeparator />
            {problems.map((message) => (
              <p
                key={message}
                className="convert-menu__problem"
                data-testid="node-menu-convert-problem-message"
              >
                {message}
              </p>
            ))}
          </>
        ) : null}
      </ContextMenuSubContent>
    </ContextMenuSub>
  );
}
