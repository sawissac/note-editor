import {
  IconAbc,
  IconAdjustmentsHorizontal,
  IconBookmarkPlus,
  IconFilterOff,
  IconHistory,
  IconSettings,
  IconTextScan2,
} from "@tabler/icons-react";
import { Search } from "lucide-react";
import * as React from "react";

import { TagDot } from "@/components/tag-chip";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import { FileIcon } from "@/lib/file-icons";
import { type FileKind, KIND_LABEL, kindOf } from "@/lib/file-types";
import { useAppDispatch, useAppSelector } from "@/store";
import { selectTreeNodes } from "@/store/selectors";
import { metaActions } from "@/store/meta-slice";
import { uiActions } from "@/store/ui-slice";
import { MOD_KEY } from "@/features/explorer/copy-text";

/**
 * The explorer's search bar, under its header:
 *
 * - The field filters the tree by name as you type (fuzzy; a `/` matches
 *   the whole path). Set to "File contents", it searches inside files
 *   instead and the tree gives way to a list of hits.
 * - One options button beside it holds the choices: what to search
 *   (names / contents), which file types to keep (every type in the
 *   workspace, with its count) and which tags a file must carry. It shows
 *   as pressed, with a badge, while any differs from the default. The same
 *   menu saves the current search and reruns saved ones (managed in the
 *   Workspace hub's "Saved searches").
 * - Keys: ↓ moves into the results, ↵ opens the first, Esc clears (then
 *   leaves the field). ⌘⇧E or `/` in the tree brings the caret here.
 *
 * State lives in `ui.explorerSearch`, so the palette and the shortcut can
 * reach it. CSS: BEM block `explorer-search` (`src/styles/explorer.css`).
 *
 * @param inputRef - The field, for the tree to hand focus back to.
 * @param onSubmit - ↵: open the first result.
 * @param onLeave - ↓ / Esc on an empty field: focus the results / tree.
 * @param summary - What the current filter found; shown under the bar.
 */
export function ExplorerSearch({
  inputRef,
  onSubmit,
  onLeave,
  summary,
  inline = false,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  /** Placed in a toolbar (Home) rather than under the explorer header:
   *  no own border or padding. */
  inline?: boolean;
  onSubmit: () => void;
  onLeave: () => void;
  summary?: React.ReactNode;
}) {
  const dispatch = useAppDispatch();
  const { query, mode, kinds } = useAppSelector((s) => s.ui.explorerSearch);
  const focusRequested = useAppSelector((s) => s.ui.explorerSearchFocus);
  const content = mode === "content";

  // ⌘⇧E / the palette asked for the field: take the caret once mounted.
  React.useEffect(() => {
    if (!focusRequested) return;
    const input = inputRef.current;
    if (!input) return;
    input.focus();
    input.select();
    dispatch(uiActions.explorerSearchFocusHandled());
  }, [focusRequested, inputRef, dispatch]);

  const setQuery = (next: string) =>
    dispatch(uiActions.explorerSearchSet({ query: next }));

  return (
    <div
      className={cn("explorer-search", inline && "explorer-search--inline")}
      data-testid="explorer-search"
    >
      <div className="explorer-search__bar">
        <Input
          ref={inputRef}
          icon={Search}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onClear={() => setQuery("")}
          clearLabel="Clear search"
          placeholder={content ? "Search inside files" : "Filter files"}
          aria-label={
            content ? "Search inside files" : "Filter files by name or path"
          }
          spellCheck={false}
          autoComplete="off"
          data-testid="explorer-search-input"
          className="explorer-search__field"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              if (query) setQuery("");
              else onLeave();
            } else if (e.key === "ArrowDown") {
              e.preventDefault();
              onLeave();
            } else if (e.key === "Enter") {
              e.preventDefault();
              onSubmit();
            }
          }}
        />
        <SearchOptions />
      </div>
      {summary ? (
        <p
          className="explorer-search__summary"
          data-testid="explorer-search-summary-message"
          aria-live="polite"
        >
          {summary}
        </p>
      ) : null}
    </div>
  );
}

/** Every file kind present in the workspace, with a count and a sample name. */
function useKindOptions() {
  const nodes = useAppSelector(selectTreeNodes);
  return React.useMemo(() => {
    const byKind = new Map<FileKind, { count: number; sample: string }>();
    for (const node of Object.values(nodes)) {
      if (node.type !== "file") continue;
      const kind = kindOf(node.name);
      const entry = byKind.get(kind);
      if (entry) entry.count++;
      else byKind.set(kind, { count: 1, sample: node.name });
    }
    return [...byKind.entries()]
      .map(([kind, v]) => ({ kind, label: KIND_LABEL[kind], ...v }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [nodes]);
}

/** Every tag, with how many existing files carry it, by name. */
function useTagOptions() {
  const tags = useAppSelector((s) => s.meta.tags);
  const fileTags = useAppSelector((s) => s.meta.fileTags);
  const nodes = useAppSelector(selectTreeNodes);
  return React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const [nodeId, list] of Object.entries(fileTags)) {
      if (nodes[nodeId]?.type !== "file") continue;
      for (const t of list) counts.set(t, (counts.get(t) ?? 0) + 1);
    }
    return Object.values(tags)
      .map((tag) => ({ tag, count: counts.get(tag.id) ?? 0 }))
      .sort((a, b) => a.tag.name.localeCompare(b.tag.name));
  }, [tags, fileTags, nodes]);
}

/**
 * The one options button: "Search in" (names / contents), "Show only"
 * (file types), "Tagged" (tags) and saved searches. Pressed while a filter
 * is off its default; the badge counts the choices that are on (contents
 * search counts as one).
 */
function SearchOptions() {
  const dispatch = useAppDispatch();
  const { query, mode, kinds, tags } = useAppSelector(
    (s) => s.ui.explorerSearch,
  );
  const saved = useAppSelector((s) => s.meta.savedSearches);
  const options = useKindOptions();
  const tagOptions = useTagOptions();
  const on = new Set(kinds);
  const tagOn = new Set(tags);
  const content = mode === "content";
  const active = kinds.length + tags.length + (content ? 1 : 0);
  const canSave = query.trim() !== "" || kinds.length > 0 || tags.length > 0;

  const toggleTag = (id: string) =>
    dispatch(
      uiActions.explorerSearchSet({
        tags: tagOn.has(id) ? tags.filter((t) => t !== id) : [...tags, id],
      }),
    );

  const saveSearch = () => {
    const text = query.trim();
    const name =
      (content ? "Contents: " : "") +
      (text || `${active} filter${active === 1 ? "" : "s"}`);
    dispatch(metaActions.searchSaved({ name, query: text, mode, kinds, tags }));
    dispatch(uiActions.explorerFlashSet("Saved search"));
  };

  const toggle = (kind: string) =>
    dispatch(
      uiActions.explorerSearchSet({
        kinds: on.has(kind)
          ? kinds.filter((k) => k !== kind)
          : [...kinds, kind],
      }),
    );

  const label = [
    content ? "searching file contents" : null,
    kinds.length
      ? `${kinds.length} type${kinds.length === 1 ? "" : "s"}`
      : null,
    tags.length ? `${tags.length} tag${tags.length === 1 ? "" : "s"}` : null,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={
                label
                  ? `Search and filter options (${label})`
                  : "Search and filter options"
              }
              data-testid="explorer-search-options-trigger"
              className={cn(
                "explorer-search__toggle",
                active > 0 && "explorer-search__toggle--pressed",
              )}
            >
              <IconAdjustmentsHorizontal />
              {active ? (
                <span
                  className="explorer-search__badge"
                  data-testid="explorer-search-options-count-message"
                >
                  {active}
                </span>
              ) : null}
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom">Search and filter options</TooltipContent>
      </Tooltip>
      <DropdownMenuContent
        align="end"
        className="explorer-search__menu"
        // Never past the window edge: the type list scrolls inside instead.
        collisionPadding={8}
        data-testid="explorer-search-options-content"
        // Keep the caret where it was: the tree or the field.
        onCloseAutoFocus={(e) => e.preventDefault()}
      >
        <DropdownMenuLabel>Search in</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={mode}
          onValueChange={(next) => {
            dispatch(
              uiActions.explorerSearchSet({
                mode: next === "content" ? "content" : "name",
              }),
            );
          }}
        >
          <DropdownMenuRadioItem
            className="explorer-search__item"
            value="name"
            data-testid="explorer-search-options-name-item"
            // Stay open: the types below are often set in the same visit.
            onSelect={(e) => e.preventDefault()}
          >
            <IconAbc />
            File names
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem
            className="explorer-search__item"
            value="content"
            data-testid="explorer-search-options-content-item"
            // Stay open: the types below are often set in the same visit.
            onSelect={(e) => e.preventDefault()}
          >
            <IconTextScan2 />
            File contents
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Show only</DropdownMenuLabel>
        <div
          className="explorer-search__kinds"
          data-testid="explorer-search-options-kind-list"
        >
          {options.length === 0 ? (
            <DropdownMenuItem disabled>No files yet</DropdownMenuItem>
          ) : (
            options.map((o) => (
              <DropdownMenuCheckboxItem
                className="explorer-search__item"
                key={o.kind}
                checked={on.has(o.kind)}
                onSelect={() => toggle(o.kind)}
                data-testid={`explorer-search-options-kind-${o.kind}-item`}
              >
                <FileIcon name={o.sample} />
                <span className="explorer-search__kind">{o.label}</span>
                <span className="explorer-search__kind-count">{o.count}</span>
              </DropdownMenuCheckboxItem>
            ))
          )}
        </div>
        {tagOptions.length ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Tagged</DropdownMenuLabel>
            <div
              className="explorer-search__kinds"
              data-testid="explorer-search-options-tag-list"
            >
              {tagOptions.map(({ tag, count }) => (
                <DropdownMenuCheckboxItem
                  className="explorer-search__item"
                  key={tag.id}
                  checked={tagOn.has(tag.id)}
                  onSelect={(e) => {
                    e.preventDefault();
                    toggleTag(tag.id);
                  }}
                  data-testid={`explorer-search-options-tag-${tag.id}-item`}
                >
                  <TagDot tag={tag} />
                  <span className="explorer-search__kind">{tag.name}</span>
                  <span className="explorer-search__kind-count">{count}</span>
                </DropdownMenuCheckboxItem>
              ))}
            </div>
          </>
        ) : null}
        {active ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              data-testid="explorer-search-options-reset-item"
              onSelect={() =>
                dispatch(
                  uiActions.explorerSearchSet({
                    mode: "name",
                    kinds: [],
                    tags: [],
                  }),
                )
              }
            >
              <IconFilterOff />
              Reset options
            </DropdownMenuItem>
          </>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Saved searches</DropdownMenuLabel>
        <DropdownMenuItem
          disabled={!canSave}
          data-testid="explorer-search-options-save-item"
          onSelect={saveSearch}
        >
          <IconBookmarkPlus />
          Save this search
        </DropdownMenuItem>
        {saved.length ? (
          <div
            className="explorer-search__kinds"
            data-testid="explorer-search-options-saved-list"
          >
            {saved.map((item) => (
              <DropdownMenuItem
                key={item.id}
                className="explorer-search__item"
                data-testid={`explorer-search-options-saved-${item.id}-item`}
                title={describeSaved(item)}
                onSelect={() =>
                  dispatch(
                    uiActions.explorerSearchSet({
                      query: item.query,
                      mode: item.mode,
                      kinds: item.kinds,
                      tags: item.tags,
                    }),
                  )
                }
              >
                <IconHistory />
                <span className="explorer-search__kind">{item.name}</span>
              </DropdownMenuItem>
            ))}
          </div>
        ) : null}
        <DropdownMenuItem
          data-testid="explorer-search-options-manage-saved-item"
          onSelect={() => dispatch(uiActions.hubOpened("searches"))}
        >
          <IconSettings />
          Manage saved searches…
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <p className="explorer-search__hint">
          {MOD_KEY}⇧E, or / in the tree, jumps to search
        </p>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** One line about what a saved search does, for its tooltip. */
export function describeSaved(item: {
  query: string;
  mode: "name" | "content";
  kinds: string[];
  tags: string[];
}) {
  const parts = [
    item.query
      ? `${item.mode === "content" ? "Inside files" : "Names"}: “${item.query}”`
      : item.mode === "content"
        ? "Inside files"
        : "Any name",
  ];
  if (item.kinds.length)
    parts.push(
      item.kinds.map((k) => KIND_LABEL[k as FileKind] ?? k).join(", "),
    );
  if (item.tags.length)
    parts.push(`${item.tags.length} tag${item.tags.length === 1 ? "" : "s"}`);
  return parts.join(" · ");
}
