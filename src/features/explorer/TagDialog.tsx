import "@/styles/tag-dialog.css";
import "@/styles/tag-chip.css";

import { IconCheck, IconMinus, IconPlus } from "@tabler/icons-react";
import { Search } from "lucide-react";
import * as React from "react";

import { TagChip } from "@/components/tag-chip";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { useAppDispatch, useAppSelector } from "@/store";
import { metaActions, TAG_COLORS, type TagColor } from "@/store/meta-slice";
import { uiActions } from "@/store/ui-slice";

/** Whether every / some / none of the targets carry a tag. */
type TagState = "on" | "mixed" | "off";

/**
 * Edits the tags of the rows in `ui.tagTargetIds` (one file, or an explorer
 * selection). Each tag shows whether all, some or none of them carry it;
 * clicking adds it to all (or, when all have it, removes it from all).
 * Typing filters the list; Enter on a name no tag has creates that tag —
 * its color cycles through the palette — and applies it. Each tag's color
 * can be changed from its swatches. "Manage tags" opens the Workspace hub's
 * Tags section (rename, delete, browse by tag).
 *
 * Test ids: `tag-dialog` (root), `tag-dialog-search-input`,
 * `tag-dialog-list`, `tag-dialog-tag-<id>-checkbox`,
 * `tag-dialog-tag-<id>-color-<color>-button`, `tag-dialog-create-button`,
 * `tag-dialog-empty-message`, `tag-dialog-manage-button`.
 *
 * CSS: BEM block `tag-dialog` (`src/styles/tag-dialog.css`).
 */
export function TagDialog() {
  const dispatch = useAppDispatch();
  const ids = useAppSelector((s) => s.ui.tagTargetIds);
  const nodes = useAppSelector((s) => s.fs.nodes);
  const tags = useAppSelector((s) => s.meta.tags);
  const fileTags = useAppSelector((s) => s.meta.fileTags);
  const [query, setQuery] = React.useState("");
  const inputRef = React.useRef<HTMLInputElement>(null);
  const targets = ids.filter((id) => nodes[id]);
  const open = ids.length > 0;

  const close = () => {
    dispatch(uiActions.tagEditRequested([]));
    setQuery("");
  };

  const stateOf = (tagId: string): TagState => {
    const n = targets.filter((id) => fileTags[id]?.includes(tagId)).length;
    return n === 0 ? "off" : n === targets.length ? "on" : "mixed";
  };
  const usage = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const [id, list] of Object.entries(fileTags)) {
      if (!nodes[id]) continue;
      for (const t of list) counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    return counts;
  }, [fileTags, nodes]);

  const needle = query.trim().toLowerCase();
  const list = Object.values(tags)
    .filter((t) => t.name.toLowerCase().includes(needle))
    .sort((a, b) => a.name.localeCompare(b.name));
  const exact = Object.values(tags).find(
    (t) => t.name.toLowerCase() === needle,
  );

  const toggle = (tagId: string) =>
    dispatch(
      metaActions.tagAssigned({
        nodeIds: targets,
        tagId,
        on: stateOf(tagId) !== "on",
      }),
    );

  const create = () => {
    const name = query.trim();
    if (!name) return;
    if (exact) {
      if (stateOf(exact.id) !== "on") toggle(exact.id);
      setQuery("");
      return;
    }
    const color =
      TAG_COLORS[Object.keys(tags).length % TAG_COLORS.length] ?? "slate";
    const action = metaActions.tagCreated({ name, color });
    dispatch(action);
    dispatch(
      metaActions.tagAssigned({
        nodeIds: targets,
        tagId: action.payload.id,
        on: true,
      }),
    );
    setQuery("");
    inputRef.current?.focus();
  };

  const subject =
    targets.length === 1
      ? `“${nodes[targets[0]].name}”`
      : `${targets.length} items`;

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? null : close())}>
      <DialogContent
        className="w-[min(440px,92vw)]"
        data-testid="tag-dialog"
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          inputRef.current?.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Tags</DialogTitle>
          <DialogDescription className="tag-dialog__lead">
            For {subject}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="tag-dialog__body">
          <Input
            ref={inputRef}
            icon={Search}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClear={() => setQuery("")}
            placeholder="Find or create a tag"
            aria-label="Find or create a tag"
            data-testid="tag-dialog-search-input"
            autoComplete="off"
            spellCheck={false}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                create();
              }
            }}
          />
          <ul
            className="tag-dialog__list"
            aria-label="Tags"
            data-testid="tag-dialog-list"
          >
            {list.map((tag) => {
              const state = stateOf(tag.id);
              return (
                <li key={tag.id} className="tag-dialog__row">
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={
                      state === "on"
                        ? true
                        : state === "mixed"
                          ? "mixed"
                          : false
                    }
                    aria-label={`Tag ${tag.name}`}
                    data-testid={`tag-dialog-tag-${tag.id}-checkbox`}
                    className={cn(
                      "tag-dialog__check",
                      state === "on" && "tag-dialog__check--on",
                      state === "mixed" && "tag-dialog__check--mixed",
                    )}
                    onClick={() => toggle(tag.id)}
                  >
                    {state === "on" ? (
                      <IconCheck
                        aria-hidden
                        className="tag-dialog__check-icon"
                      />
                    ) : state === "mixed" ? (
                      <IconMinus
                        aria-hidden
                        className="tag-dialog__check-icon"
                      />
                    ) : null}
                  </button>
                  <button
                    type="button"
                    tabIndex={-1}
                    className="tag-dialog__name"
                    onClick={() => toggle(tag.id)}
                  >
                    <TagChip tag={tag} />
                  </button>
                  <span className="tag-dialog__count">
                    {usage.get(tag.id) ?? 0}
                  </span>
                  <span
                    className="tag-dialog__swatches"
                    role="radiogroup"
                    aria-label={`Color of ${tag.name}`}
                  >
                    {TAG_COLORS.map((color: TagColor) => (
                      <button
                        key={color}
                        type="button"
                        role="radio"
                        aria-checked={tag.color === color}
                        aria-label={color}
                        title={color}
                        data-testid={`tag-dialog-tag-${tag.id}-color-${color}-button`}
                        className={cn(
                          "tag-dialog__swatch",
                          tag.color === color && "tag-dialog__swatch--current",
                        )}
                        onClick={() =>
                          dispatch(
                            metaActions.tagUpdated({ id: tag.id, color }),
                          )
                        }
                      >
                        <span className={cn("tag-dot", `tag-dot--${color}`)} />
                      </button>
                    ))}
                  </span>
                </li>
              );
            })}
            {!list.length && !needle ? (
              <li
                className="tag-dialog__empty"
                data-testid="tag-dialog-empty-message"
              >
                No tags yet — type a name and press Enter to create one.
              </li>
            ) : null}
          </ul>
          {needle && !exact ? (
            <button
              type="button"
              className="tag-dialog__create"
              data-testid="tag-dialog-create-button"
              onClick={create}
            >
              <IconPlus aria-hidden className="size-3.5" />
              Create tag “{query.trim()}”
            </button>
          ) : null}
        </DialogBody>
        <DialogFooter>
          <button
            type="button"
            className="tag-dialog__manage"
            data-testid="tag-dialog-manage-button"
            onClick={() => {
              close();
              dispatch(uiActions.hubOpened("tags"));
            }}
          >
            Manage tags
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
