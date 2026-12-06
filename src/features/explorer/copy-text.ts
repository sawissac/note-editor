import { useAppDispatch } from "@/store";
import { uiActions } from "@/store/ui-slice";

/** ⌘ on a Mac, Ctrl elsewhere — for shortcut hints. */
export const MOD_KEY =
  typeof navigator !== "undefined" && /mac/i.test(navigator.platform)
    ? "⌘"
    : "Ctrl+";

/**
 * Copies `text`, then says so in the explorer footer (a short-lived
 * confirmation, or the warning notice if the clipboard refused) — the
 * clipboard gives no feedback of its own.
 */
export function useCopyText() {
  const dispatch = useAppDispatch();
  return async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      dispatch(uiActions.explorerFlashSet(`Copied ${what}`));
    } catch {
      dispatch(uiActions.explorerNoticeSet(`Couldn't copy ${what}`));
    }
  };
}
