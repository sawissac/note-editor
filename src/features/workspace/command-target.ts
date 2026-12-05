import { extensionOf } from "@/lib/file-types";
import { validateName } from "@/store/actions";
import type { FsNode } from "@/store/fs-slice";

/**
 * The `> file` tail shared by the palette's argument commands
 * (`:math 1 + 1 > test`, `:timer 25m > focus`, `:random a, b > names`).
 */

/**
 * Text after `>` that reads as a file name rather than the right-hand side
 * of a comparison: letters, digits, `-`, `_`, `.`, with at least one letter
 * and no spaces (`test`, `test.math`, `q3-budget`). `x > 0` stays a
 * comparison; `a > b` is read as "save to b".
 */
const FILE_LIKE = /^(?=[^\s]*[a-z])[\w\-.]+$/i;

/**
 * Splits `rest` at its last `>` when what follows names a file (or is still
 * empty, as while typing it); `>=` never splits.
 */
export function splitFileTarget(rest: string): {
  body: string;
  target: string | null;
} {
  const gt = rest.lastIndexOf(">");
  if (gt >= 0 && rest[gt + 1] !== "=") {
    const after = rest.slice(gt + 1).trim();
    if (after === "" || FILE_LIKE.test(after)) {
      return { body: rest.slice(0, gt).trim(), target: after };
    }
  }
  return { body: rest.trim(), target: null };
}

export type FileTargetPlan =
  { ok: true; name: string } | { ok: false; name: string; message: string };

/**
 * The `.ext` file `target` would create in `parentId`, or why it can't:
 * `test` → `test.ext`; another extension is refused.
 */
export function planFileTarget(
  nodes: Record<string, FsNode>,
  parentId: string | null,
  target: string,
  ext: string,
): FileTargetPlan {
  const own = extensionOf(target);
  const name = own ? target : `${target}.${ext}`;
  if (own && own !== ext)
    return { ok: false, name, message: `Use a .${ext} name, not .${own}.` };
  const error = validateName(nodes, parentId, name, "file");
  return error ? { ok: false, name, message: error } : { ok: true, name };
}
