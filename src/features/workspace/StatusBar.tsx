import { IconClock, IconCommand, IconSearch } from "@tabler/icons-react";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { FileIcon } from "@/lib/file-icons";
import { KIND_LABEL, kindOf } from "@/lib/file-types";
import { useAppDispatch, useAppSelector } from "@/store";
import { uiActions } from "@/store/ui-slice";
import { UpdateButton } from "@/features/workspace/UpdateButton";

/**
 * Bottom strip: the active file's type and last edit on the left; on the
 * right, "Update available" when a new version is waiting, and "Go to
 * file" (quick open).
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
            className="status-bar__item"
            title={`Last edited ${edited.toLocaleString()}`}
          >
            <IconClock aria-hidden className="status-bar__icon" />
            Edited {edited.toLocaleString()}
          </span>
        </>
      ) : null}
      <span className="status-bar__spacer" />
      <UpdateButton />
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
