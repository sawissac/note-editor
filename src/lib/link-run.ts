/**
 * The work behind a `.link` file: convert its source into each target's
 * format and write the targets that differ. Loaded on demand (it pulls in
 * the YAML / TOML / math.js converters) by the link pane and by the
 * background sync in `link-sync.ts`.
 */
import { convertFile } from "@/lib/data-convert";
import { countLineChanges } from "@/lib/diff-doc";
import {
  convertIdOf,
  isMirror,
  type LinkFormat,
  linkFormat,
  targetFormatsOf,
} from "@/lib/link-doc";
import { storage } from "@/lib/storage";
import type { AppDispatch } from "@/store";
import { saveContent } from "@/store/actions";
import type { FsNode } from "@/store/fs-slice";
import { uiActions } from "@/store/ui-slice";

export type TargetPlan =
  | { status: "same" }
  | { status: "changed"; output: string; added: number; removed: number }
  | { status: "error"; message: string };

const textOf = (value: unknown) => (typeof value === "string" ? value : "");

/**
 * What a run writes to each target: the source converted to the target's
 * format, compared with what the target holds now.
 */
export async function buildPlan(
  source: FsNode,
  targets: FsNode[],
  path: (id: string) => string,
): Promise<Record<string, TargetPlan>> {
  const input = {
    id: source.id,
    name: source.name,
    content: await storage.getContent(source.id),
    path: path(source.id),
  };
  const from = linkFormat(source.name);
  const entries = await Promise.all(
    targets.map(async (target): Promise<[string, TargetPlan]> => {
      const to = targetFormatsOf(from).find(
        (f: LinkFormat) => f === linkFormat(target.name),
      );
      if (!from || !to) {
        const message = from
          ? `A .${from} file can't generate .${linkFormat(target.name) ?? "this type"}.`
          : "The source can't generate files.";
        return [target.id, { status: "error", message }];
      }
      try {
        const [output, current] = await Promise.all([
          // `.md` → `.md` is a straight copy; the converter would re-flow it.
          isMirror(from, to) ? input.content : convertFile(input, convertIdOf(to)),
          storage.getContent(target.id),
        ]);
        const next = textOf(output);
        const now = textOf(current);
        if (next === now) return [target.id, { status: "same" }];
        return [
          target.id,
          { status: "changed", output: next, ...countLineChanges(now, next) },
        ];
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message.split("\n")[0]!
            : String(error);
        return [target.id, { status: "error", message }];
      }
    }),
  );
  return Object.fromEntries(entries);
}

/**
 * Re-writes every target that differs from the converted source; open
 * editors of those targets reload. Returns the ids written.
 */
export async function runGenerate(
  dispatch: AppDispatch,
  source: FsNode,
  targets: FsNode[],
  path: (id: string) => string,
): Promise<string[]> {
  const plan = await buildPlan(source, targets, path);
  const writes = targets.flatMap((t) => {
    const p = plan[t.id];
    return p?.status === "changed" ? [{ id: t.id, output: p.output }] : [];
  });
  await Promise.all(writes.map((w) => dispatch(saveContent(w.id, w.output))));
  const ids = writes.map((w) => w.id);
  if (ids.length) dispatch(uiActions.contentReplaced(ids));
  return ids;
}
