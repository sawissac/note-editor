import { setActiveTheme } from "@/lib/color-themes";
import { kindOf } from "@/lib/file-types";
import { storage } from "@/lib/storage";
import type { AppThunk } from "@/store";
import type { FsNode } from "@/store/fs-slice";
import { uiActions } from "@/store/ui-slice";

/**
 * The `:theme` command of quick open — switch the app's palette between the
 * built-in theme and any `.theme` file of the workspace, without opening it:
 *
 *     :theme          → every theme; Enter applies the selected one
 *     :theme ocean    → only themes whose name or path matches
 */

export type ThemeCommand = {
  /** Filter typed after `theme`. */
  term: string;
};

/** `theme ocean` → its filter; null when it is not `theme …`. */
export function parseThemeCommand(term: string): ThemeCommand | null {
  const match = /^theme(?:\s+([\s\S]*))?$/i.exec(term);
  return match ? { term: (match[1] ?? "").trim() } : null;
}

/** Every `.theme` file among `entries`, most recently edited first. */
export function themeEntries<T extends { node: FsNode }>(entries: T[]): T[] {
  return entries
    .filter((e) => e.node.type === "file" && kindOf(e.node.name) === "theme")
    .sort((a, b) => b.node.updatedAt - a.node.updatedAt);
}

/**
 * Paints the app with the `.theme` file `id`, as its "Apply to app" button
 * does. A file that is not a valid theme leaves the palette as it is and
 * says why in the explorer footer.
 */
export function applyThemeFile(id: string): AppThunk<Promise<void>> {
  return async (dispatch, getState) => {
    const node = getState().fs.nodes[id];
    if (!node) return;
    try {
      const [{ parseTheme }, content] = await Promise.all([
        import("@/lib/theme-doc"),
        storage.getContent(id),
      ]);
      const doc = parseTheme(typeof content === "string" ? content : "");
      setActiveTheme(doc.theme, id);
      dispatch(uiActions.explorerNoticeSet(null));
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      dispatch(
        uiActions.explorerNoticeSet(`Could not apply ${node.name}: ${reason}`),
      );
    }
  };
}
