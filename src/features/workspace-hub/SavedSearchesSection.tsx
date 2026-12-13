import "@/styles/saved-searches.css";

import {
  IconPencil,
  IconPlayerPlay,
  IconSearch,
  IconTextScan2,
  IconTrash,
} from "@tabler/icons-react";
import * as React from "react";

import { SearchArt } from "@/components/empty-art";
import { EmptyState } from "@/components/empty-state";
import { TagChip } from "@/components/tag-chip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { describeSaved } from "@/features/explorer/ExplorerSearch";
import { computeTreeFilter } from "@/features/explorer/tree-filter";
import { type FileKind, KIND_LABEL } from "@/lib/file-types";
import { type AppDispatch, useAppDispatch, useAppSelector } from "@/store";
import { metaActions, type SavedSearch } from "@/store/meta-slice";
import { uiActions } from "@/store/ui-slice";
import {
  AnimatedNumber,
  MotionItem,
  MotionList,
  Swap,
} from "@/features/workspace-hub/hub-motion";

/** Applies a saved search to the explorer and shows it there. */
export function runSavedSearch(dispatch: AppDispatch, item: SavedSearch) {
  dispatch(
    uiActions.explorerSearchSet({
      query: item.query,
      mode: item.mode,
      kinds: item.kinds,
      tags: item.tags,
    }),
  );
  dispatch(uiActions.homeSet(false));
  dispatch(uiActions.sidebarSet(true));
  dispatch(uiActions.hubOpened(null));
}

/**
 * Workspace hub section: the searches saved from the explorer's search
 * options ("Save this search"). Each row shows what it matches — name or
 * contents, query, types and tags — and, for name searches, how many files
 * match right now. Run applies it to the explorer and closes the hub;
 * the pencil renames inline (Enter saves, Esc cancels); the bin deletes.
 * Saved searches also run from quick open (`:` → "Run saved search").
 *
 * Test ids: `saved-searches-section-list`, `-empty-message`,
 * `saved-searches-section-row-<id>`, `-run-<id>-button`,
 * `-rename-<id>-button`, `-rename-<id>-input`, `-delete-<id>-button`,
 * `-count-<id>-message`.
 *
 * CSS: BEM block `saved-searches` (`src/styles/saved-searches.css`).
 */
export function SavedSearchesSection() {
  const dispatch = useAppDispatch();
  const saved = useAppSelector((s) => s.meta.savedSearches);
  const nodes = useAppSelector((s) => s.fs.nodes);
  const tags = useAppSelector((s) => s.meta.tags);
  const fileTags = useAppSelector((s) => s.meta.fileTags);
  const [editing, setEditing] = React.useState<string | null>(null);
  const [draft, setDraft] = React.useState("");

  const counts = React.useMemo(() => {
    const out = new Map<string, number>();
    for (const item of saved) {
      if (item.mode !== "name") continue;
      const filter = computeTreeFilter(
        nodes,
        item.query,
        item.kinds,
        item.tags,
        fileTags,
      );
      out.set(
        item.id,
        filter
          ? filter.fileCount
          : Object.values(nodes).filter((n) => n.type === "file").length,
      );
    }
    return out;
  }, [saved, nodes, fileTags]);

  const commit = (id: string) => {
    const name = draft.trim();
    if (name) dispatch(metaActions.searchUpdated({ id, name }));
    setEditing(null);
  };

  if (!saved.length) {
    return (
      <EmptyState
        compact
        art={<SearchArt />}
        title="No saved searches yet"
        testId="saved-searches-section-empty-message"
      >
        Type in the explorer's search field, open its options button and pick
        “Save this search”. Saved searches rerun from here, from the same menu,
        or from quick open.
      </EmptyState>
    );
  }

  return (
    <div className="saved-searches">
      <p className="saved-searches__lead">
        Rerun a search with its types and tags in one click. Name searches show
        how many files match now.
      </p>
      <MotionList
        className="saved-searches__list"
        testId="saved-searches-section-list"
      >
        {saved.map((item, index) => {
          const count = counts.get(item.id);
          const Icon = item.mode === "content" ? IconTextScan2 : IconSearch;
          return (
            <MotionItem
              key={item.id}
              index={index}
              className="saved-searches__row"
              testId={`saved-searches-section-row-${item.id}`}
            >
              <Icon aria-hidden className="saved-searches__icon" />
              <div className="saved-searches__main">
                <Swap id={editing === item.id ? "edit" : "view"}>
                  {editing === item.id ? (
                    <Input
                      autoFocus
                      value={draft}
                      aria-label="Saved search name"
                      className="saved-searches__rename"
                      data-testid={`saved-searches-section-rename-${item.id}-input`}
                      onChange={(e) => setDraft(e.target.value)}
                      onBlur={() => commit(item.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          commit(item.id);
                        } else if (e.key === "Escape") {
                          e.preventDefault();
                          e.stopPropagation();
                          setEditing(null);
                        }
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      className="saved-searches__name"
                      title={`Run — ${describeSaved(item)}`}
                      data-testid={`saved-searches-section-name-${item.id}-button`}
                      onClick={() => runSavedSearch(dispatch, item)}
                    >
                      {item.name}
                    </button>
                  )}
                </Swap>
                <span className="saved-searches__meta">
                  {item.mode === "content" ? "Inside files" : "Names"}
                  {item.query ? ` · “${item.query}”` : ""}
                  {item.kinds.length
                    ? ` · ${item.kinds
                        .map((k) => KIND_LABEL[k as FileKind] ?? k)
                        .join(", ")}`
                    : ""}
                  {item.tags.map((t) =>
                    tags[t] ? <TagChip key={t} tag={tags[t]} /> : null,
                  )}
                </span>
              </div>
              {count !== undefined ? (
                <span
                  className="saved-searches__count"
                  data-testid={`saved-searches-section-count-${item.id}-message`}
                  title={`${count} matching file${count === 1 ? "" : "s"} now`}
                >
                  <AnimatedNumber value={count} />
                </span>
              ) : null}
              <div className="saved-searches__actions">
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label={`Run ${item.name}`}
                  data-testid={`saved-searches-section-run-${item.id}-button`}
                  onClick={() => runSavedSearch(dispatch, item)}
                >
                  <IconPlayerPlay />
                </Button>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label={`Rename ${item.name}`}
                  data-testid={`saved-searches-section-rename-${item.id}-button`}
                  onClick={() => {
                    setDraft(item.name);
                    setEditing(item.id);
                  }}
                >
                  <IconPencil />
                </Button>
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label={`Delete ${item.name}`}
                  data-testid={`saved-searches-section-delete-${item.id}-button`}
                  onClick={() => dispatch(metaActions.searchDeleted(item.id))}
                >
                  <IconTrash />
                </Button>
              </div>
            </MotionItem>
          );
        })}
      </MotionList>
    </div>
  );
}
