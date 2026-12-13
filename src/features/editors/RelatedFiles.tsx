import "@/styles/related-files.css";

import { IconAffiliate, IconColumns2, IconTag } from "@tabler/icons-react";
import * as React from "react";

import { FilePreviewCard } from "@/components/file-preview-card";
import { TagChip } from "@/components/tag-chip";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useWorkspaceScan } from "@/features/workspace-hub/use-workspace-scan";
import { cn } from "@/lib/cn";
import { FileIcon } from "@/lib/file-icons";
import { relatedFiles } from "@/lib/related-files";
import * as ui from "@/lib/ui-styles";
import { openFile } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import { getPath } from "@/store/selectors";
import { tabsActions } from "@/store/tabs-slice";
import { uiActions } from "@/store/ui-slice";

/** The file stays put this long before suggestions are worked out. */
const IDLE_MS = 2500;

/**
 * "Related files" in the pane toolbar: a button that, once the file has
 * been open a moment (or as soon as it is clicked), scans the workspace and
 * shows how many files relate to this one — links either way, shared tags,
 * the same folder, similar names, shared words, edits close in time (see
 * `@/lib/related-files`). The popover lists them with their reasons; a
 * click opens one, the columns button opens it beside this file in a
 * split. The current file's tags sit on top, with "Edit tags".
 *
 * @remarks
 * The workspace scan only runs once the file has idled for
 * {@link IDLE_MS}, or the popover is open; after that it refreshes when
 * files change (debounced in `useWorkspaceScan`).
 *
 * Accessibility: the trigger's accessible name includes the count; each
 * row is a button named by the file name, the split button by "Open … beside".
 *
 * Test ids: `related-files-trigger`, `related-files-count-message`,
 * `related-files-content`, `related-files-list`,
 * `related-files-item-<id>-button`, `related-files-beside-<id>-button`,
 * `related-files-edit-tags-button`, `related-files-empty-message`,
 * `related-files-tag-<tagId>`.
 *
 * CSS: BEM block `related-files` (`src/styles/related-files.css`).
 *
 * @param props.id - The file in this pane.
 */
export function RelatedFiles({ id }: { id: string }) {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const tags = useAppSelector((s) => s.meta.tags);
  const fileTags = useAppSelector((s) => s.meta.fileTags);
  const [open, setOpen] = React.useState(false);
  const [idle, setIdle] = React.useState(false);

  React.useEffect(() => {
    setIdle(false);
    const timer = setTimeout(() => setIdle(true), IDLE_MS);
    return () => clearTimeout(timer);
  }, [id]);

  const scan = useWorkspaceScan(open || idle);
  const related = React.useMemo(
    () => (scan ? relatedFiles(id, nodes, scan, { tags, fileTags }) : null),
    [scan, id, nodes, tags, fileTags],
  );
  const count = related?.length ?? 0;
  const myTags = (fileTags[id] ?? []).filter((t) => tags[t]);

  const go = (target: string) => {
    setOpen(false);
    dispatch(openFile(target));
  };
  const beside = (target: string) => {
    setOpen(false);
    dispatch(
      tabsActions.splitOpened({ id: target, side: "end", orientation: "row" }),
    );
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              data-testid="related-files-trigger"
              aria-label={
                related ? `Related files (${count})` : "Related files"
              }
              className={cn(
                ui.paneToolbarBtn,
                "w-7 px-0",
                "related-files__trigger",
              )}
            >
              <IconAffiliate />
              {count ? (
                <span
                  aria-hidden
                  className="related-files__badge"
                  data-testid="related-files-count-message"
                >
                  {count}
                </span>
              ) : null}
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom">
          Related files — linked, tagged alike or about the same thing
        </TooltipContent>
      </Tooltip>
      <PopoverContent
        align="end"
        className="related-files__panel"
        data-testid="related-files-content"
      >
        <p className="related-files__heading">Tags</p>
        <div className="related-files__tags">
          {myTags.length ? (
            myTags.map((t) => (
              <TagChip
                key={t}
                tag={tags[t]}
                testId={`related-files-tag-${t}`}
              />
            ))
          ) : (
            <span className="related-files__tags-empty">No tags yet</span>
          )}
          <button
            type="button"
            className="related-files__edit-tags"
            data-testid="related-files-edit-tags-button"
            onClick={() => {
              setOpen(false);
              dispatch(uiActions.tagEditRequested([id]));
            }}
          >
            <IconTag aria-hidden className="size-3" />
            Edit tags
          </button>
        </div>
        <p className="related-files__heading">Related files</p>
        {!related ? (
          <p className="related-files__note">Looking through the workspace…</p>
        ) : !related.length ? (
          <p
            className="related-files__note"
            data-testid="related-files-empty-message"
          >
            Nothing related yet. Link notes to each other, tag files alike or
            keep them in one folder to see them here.
          </p>
        ) : (
          <ul className="related-files__list" data-testid="related-files-list">
            {related.map((r) => {
              const node = nodes[r.id];
              if (!node) return null;
              const folder = getPath(nodes, node.parentId).join(" / ");
              return (
                <li key={r.id} className="related-files__item">
                  <FilePreviewCard id={r.id} side="left">
                    <button
                      type="button"
                      className="related-files__open"
                      data-testid={`related-files-item-${r.id}-button`}
                      onClick={() => go(r.id)}
                    >
                      <span className="related-files__name">
                        <FileIcon name={node.name} />
                        {node.name}
                      </span>
                      <span className="related-files__folder">
                        {folder || "Top level"}
                      </span>
                      <span className="related-files__reasons">
                        {r.reasons.slice(0, 3).map((reason) => (
                          <span key={reason} className="related-files__reason">
                            {reason}
                          </span>
                        ))}
                      </span>
                    </button>
                  </FilePreviewCard>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        className="related-files__beside"
                        aria-label={`Open ${node.name} beside`}
                        data-testid={`related-files-beside-${r.id}-button`}
                        onClick={() => beside(r.id)}
                      >
                        <IconColumns2 aria-hidden className="size-3.5" />
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="left">
                      Open beside this file
                    </TooltipContent>
                  </Tooltip>
                </li>
              );
            })}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
