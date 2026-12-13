import {
  IconAlertTriangle,
  IconCircleCheck,
  IconClock,
  IconCommand,
  IconFiles,
  IconFolder,
  IconKeyboard,
  IconLoader2,
  IconPointer,
  IconSearch,
  IconTrash,
} from "@tabler/icons-react";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { FileIcon } from "@/lib/file-icons";
import { KIND_LABEL, kindOf } from "@/lib/file-types";
import { effectiveKeys, formatChord, GLOBAL_SHORTCUTS } from "@/lib/keymap";
import { cn } from "@/lib/cn";
import { useAppDispatch, useAppSelector } from "@/store";
import { getPath, selectNodeCounts } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";

const SHORTCUT_SHEET = GLOBAL_SHORTCUTS.find((s) => s.id === "shortcuts")!;

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/**
 * Bottom strip. Left, with a file open: its type, folder, save state and
 * last edit. With nothing open: the workspace's file / folder counts and
 * the item selected in the explorer, so the strip never sits empty.
 * Folder and last edit drop out below `md`. Right: Trash (while it holds
 * anything), the shortcuts cheat sheet and "Go to file" (quick open).
 *
 * CSS: BEM block `status-bar` (`src/styles/status-bar.css`).
 */
export function StatusBar() {
  const dispatch = useAppDispatch();
  const node = useAppSelector((s) =>
    s.tabs.activeId ? s.fs.nodes[s.tabs.activeId] : undefined,
  );
  const isMac = navigator.platform.toLowerCase().includes("mac");
  const mod = isMac ? "⌘" : "Ctrl+";
  const edited = node ? new Date(node.updatedAt) : undefined;
  const folder = useAppSelector((s) => {
    const id = s.tabs.activeId ? s.fs.nodes[s.tabs.activeId]?.parentId : null;
    return id ? getPath(s.fs.nodes, id).join("/") : "";
  });
  const saveState = useAppSelector((s) =>
    s.tabs.activeId ? s.ui.saveState[s.tabs.activeId] : undefined,
  );
  const counts = useAppSelector(selectNodeCounts);
  const selected = useAppSelector((s) =>
    s.fs.selectedId ? s.fs.nodes[s.fs.selectedId] : undefined,
  );
  const trashCount = useAppSelector((s) => s.trash.entries.length);
  const shortcutsKeys = useAppSelector((s) =>
    effectiveKeys(SHORTCUT_SHEET, s.settings.keymap),
  );

  return (
    <footer className="status-bar" data-testid="status-bar">
      {node && edited ? (
        <>
          <span
            className="status-bar__item"
            title="File type — decides which editor opens"
          >
            <FileIcon name={node.name} />
            {KIND_LABEL[kindOf(node.name)]}
          </span>
          <span
            className="status-bar__item status-bar__item--minor"
            data-testid="status-bar-folder"
            title={`In ${folder ? `/${folder}` : "the workspace root"}`}
          >
            <IconFolder aria-hidden className="status-bar__icon" />/{folder}
          </span>
          <span
            className={cn(
              "status-bar__item",
              saveState === "error" && "status-bar__item--error",
            )}
            data-testid="status-bar-save-state"
            aria-live="polite"
          >
            {saveState === "saving" ? (
              <>
                <IconLoader2
                  aria-hidden
                  className="status-bar__icon status-bar__icon--spinning"
                />
                Saving…
              </>
            ) : saveState === "error" ? (
              <>
                <IconAlertTriangle aria-hidden className="status-bar__icon" />
                Not saved
              </>
            ) : (
              <>
                <IconCircleCheck aria-hidden className="status-bar__icon" />
                Saved
              </>
            )}
          </span>
          <span
            className="status-bar__item status-bar__item--minor"
            title={`Last edited ${edited.toLocaleString()}`}
          >
            <IconClock aria-hidden className="status-bar__icon" />
            Edited {edited.toLocaleString()}
          </span>
        </>
      ) : (
        <>
          <span
            className="status-bar__item"
            data-testid="status-bar-workspace-count"
            title="In this workspace"
          >
            <IconFiles aria-hidden className="status-bar__icon" />
            {counts.files || counts.folders
              ? `${plural(counts.files, "file", "files")} · ${plural(counts.folders, "folder", "folders")}`
              : "Empty workspace"}
          </span>
          {selected ? (
            <span
              className="status-bar__item status-bar__item--minor"
              data-testid="status-bar-selected"
              title="Selected in the explorer"
            >
              <IconPointer aria-hidden className="status-bar__icon" />
              {selected.type === "folder" ? (
                <IconFolder aria-hidden className="status-bar__icon" />
              ) : (
                <FileIcon name={selected.name} />
              )}
              {selected.name}
            </span>
          ) : null}
        </>
      )}
      <span className="status-bar__spacer" />
      {trashCount ? (
        <Button
          type="button"
          variant="ghost"
          size="xs"
          data-testid="status-bar-trash-button"
          aria-label={`Trash, ${trashCount} ${trashCount === 1 ? "item" : "items"}`}
          title={`Trash — ${trashCount} deleted ${trashCount === 1 ? "item" : "items"}, restorable for 30 days`}
          className="status-bar__action status-bar__action--badged"
          onClick={() => dispatch(uiActions.trashOpenSet(true))}
        >
          <IconTrash aria-hidden className="status-bar__icon" />
          {/* Notification badge: how many deletes wait in the trash. */}
          <span
            aria-hidden
            className="status-bar__badge"
            data-testid="status-bar-trash-count"
          >
            {trashCount > 99 ? "99+" : trashCount}
          </span>
        </Button>
      ) : null}
      <Button
        type="button"
        variant="ghost"
        size="xs"
        data-testid="status-bar-shortcuts-button"
        aria-label="Keyboard shortcuts"
        title={`Keyboard shortcuts (${shortcutsKeys ? `${formatChord(shortcutsKeys).join(isMac ? "" : "+")} or ` : ""}?)`}
        className="status-bar__action"
        onClick={() => dispatch(uiActions.shortcutsOpenSet(true))}
      >
        <IconKeyboard aria-hidden className="status-bar__icon" />
      </Button>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            data-testid="status-bar-quick-open-button"
            aria-label={`Go to file (${mod}P)`}
            className="status-bar__action"
            onClick={() => dispatch(uiActions.quickOpenSet(true))}
          >
            <IconSearch aria-hidden className="status-bar__icon" />
            Go to file
            {/* Square caps, like the palette's own key hints. */}
            <span aria-hidden className="status-bar__keys">
              {isMac ? (
                <Kbd className="status-bar__key">
                  <IconCommand className="status-bar__glyph" />
                </Kbd>
              ) : (
                <Kbd className="status-bar__key status-bar__key--wide">
                  Ctrl
                </Kbd>
              )}
              <Kbd className="status-bar__key">P</Kbd>
            </span>
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top">
          Find or create files · : commands · # search in files · :math
          calculate
        </TooltipContent>
      </Tooltip>
    </footer>
  );
}
