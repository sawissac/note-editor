import { IconChevronRight } from "@tabler/icons-react";
import * as React from "react";

import { SearchArt } from "@/components/empty-art";
import { FilePreviewCard } from "@/components/file-preview-card";
import { TagDot } from "@/components/tag-chip";
import { EmptyState } from "@/components/empty-state";
import { Button } from "@/components/ui/button";
import { hasTags } from "@/features/explorer/tree-filter";
import { cn } from "@/lib/cn";
import { FileIcon } from "@/lib/file-icons";
import { kindOf } from "@/lib/file-types";
import { openFile } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import { getPath } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";
import {
  type ContentHit,
  openContentHit,
  useContentSearch,
} from "@/features/workspace/use-content-search";

const NO_TAGS: readonly string[] = [];

/** Items the arrow keys walk: file headers and their line hits. */
const ITEM = "[data-result-item]";

/**
 * The explorer's "Search inside files" results, in place of the tree:
 * matching lines grouped under their file, the match highlighted. A click
 * (or ↵) on a line opens the file and jumps to that match (the dual search
 * bar opens on it); a file's header folds its lines away, a double-click
 * opens the file. Hovering a header previews the file; its tags show as
 * dots.
 *
 * Keys: ↑ / ↓ walk the list (↑ from the top returns to the search field),
 * ← / → fold / unfold a file, Esc goes back to the field.
 *
 * CSS: BEM block `explorer-results` (`src/styles/explorer.css`).
 *
 * @param query - The text to find (2+ characters; case-insensitive).
 * @param kinds - File kinds to keep; empty = all.
 * @param tags - Tag ids a file must carry; empty = any.
 * @param listRef - The list, so the search field can hand focus to it.
 * @param onExit - ↑ past the top / Esc: back to the search field.
 */
export function ContentResults({
  query,
  kinds,
  tags: tagFilter = NO_TAGS,
  listRef,
  onExit,
}: {
  query: string;
  kinds: readonly string[];
  /** Tag ids a file must carry (all); empty = any. */
  tags?: readonly string[];
  listRef: React.RefObject<HTMLDivElement | null>;
  onExit: () => void;
}) {
  const dispatch = useAppDispatch();
  const nodes = useAppSelector((s) => s.fs.nodes);
  const activeId = useAppSelector((s) => s.tabs.activeId);
  const tags = useAppSelector((s) => s.meta.tags);
  const fileTags = useAppSelector((s) => s.meta.fileTags);
  const { hits, busy } = useContentSearch(nodes, query, true);
  const [folded, setFolded] = React.useState<ReadonlySet<string>>(new Set());

  const groups = React.useMemo(() => {
    const keep = kinds.length ? new Set(kinds) : null;
    const byFile = new Map<string, ContentHit[]>();
    for (const hit of hits) {
      const node = nodes[hit.fileId];
      if (!node || (keep && !keep.has(kindOf(node.name)))) continue;
      if (tagFilter.length && !hasTags(fileTags[hit.fileId], tagFilter)) {
        continue;
      }
      const list = byFile.get(hit.fileId);
      if (list) list.push(hit);
      else byFile.set(hit.fileId, [hit]);
    }
    return [...byFile.entries()].map(([fileId, list]) => ({
      node: nodes[fileId],
      path: getPath(nodes, nodes[fileId].parentId).join("/"),
      hits: list,
    }));
  }, [hits, nodes, kinds, tagFilter, fileTags]);

  const toggle = (id: string, fold?: boolean) =>
    setFolded((prev) => {
      const next = new Set(prev);
      if (fold ?? !next.has(id)) next.add(id);
      else next.delete(id);
      return next;
    });

  const onKeyDown = (e: React.KeyboardEvent) => {
    const items = [
      ...(listRef.current?.querySelectorAll<HTMLElement>(ITEM) ?? []),
    ];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const fileId = (document.activeElement as HTMLElement | null)?.dataset
      .resultFile;
    switch (e.key) {
      case "ArrowDown":
        e.preventDefault();
        items[Math.min(items.length - 1, at + 1)]?.focus();
        break;
      case "ArrowUp":
        e.preventDefault();
        if (at <= 0) onExit();
        else items[at - 1]?.focus();
        break;
      case "ArrowLeft":
        if (!fileId) break;
        e.preventDefault();
        toggle(fileId, true);
        listRef.current
          ?.querySelector<HTMLElement>(`[data-result-header="${fileId}"]`)
          ?.focus();
        break;
      case "ArrowRight":
        if (!fileId) break;
        e.preventDefault();
        toggle(fileId, false);
        break;
      case "Escape":
        e.preventDefault();
        onExit();
        break;
    }
  };

  const needle = query.trim();
  const total = groups.reduce((n, g) => n + g.hits.length, 0);

  return (
    <div
      ref={listRef}
      role="list"
      aria-label="Matches inside files"
      aria-busy={busy}
      data-testid="explorer-results-list"
      className="explorer-results"
      onKeyDown={onKeyDown}
    >
      {needle.length < 2 ? (
        <p className="explorer-results__note">
          Type at least two characters to search inside files.
        </p>
      ) : busy && total === 0 ? (
        <p
          className="explorer-results__note"
          data-testid="explorer-results-busy-message"
        >
          Searching…
        </p>
      ) : total === 0 ? (
        <EmptyState
          compact
          art={<SearchArt />}
          title={<>Nothing inside your files matches “{needle}”</>}
          testId="explorer-results-empty-message"
          actions={
            <Button
              size="xs"
              variant="outline"
              data-testid="explorer-results-clear-button"
              onClick={() => dispatch(uiActions.explorerSearchCleared())}
            >
              Clear search
            </Button>
          }
        >
          Case-insensitive. Word, Excel, PDF, images and secret files are
          skipped.
        </EmptyState>
      ) : (
        <>
          <p
            className="explorer-results__summary"
            data-testid="explorer-results-summary-message"
            aria-live="polite"
          >
            {total} match{total === 1 ? "" : "es"} in {groups.length} file
            {groups.length === 1 ? "" : "s"}
            {busy ? " · searching…" : ""}
          </p>
          {groups.map(({ node, path, hits: list }) => {
            const isFolded = folded.has(node.id);
            return (
              <div
                key={node.id}
                role="listitem"
                className="explorer-results__group"
                data-testid={`explorer-results-group-${node.id}`}
              >
                <FilePreviewCard id={node.id}>
                  <button
                    type="button"
                    data-result-item
                    data-result-file={node.id}
                    data-result-header={node.id}
                    aria-expanded={!isFolded}
                    data-testid={`explorer-results-file-${node.id}-button`}
                    className={cn(
                      "explorer-results__file",
                      activeId === node.id && "explorer-results__file--active",
                    )}
                    onClick={() => toggle(node.id)}
                    onDoubleClick={() => dispatch(openFile(node.id))}
                    title={`${path ? `${path}/` : ""}${node.name}`}
                  >
                    <IconChevronRight
                      aria-hidden
                      className={cn(
                        "explorer-results__chevron",
                        !isFolded && "explorer-results__chevron--open",
                      )}
                    />
                    <FileIcon name={node.name} />
                    <span className="explorer-results__name">{node.name}</span>
                    {path ? (
                      <span className="explorer-results__path">{path}</span>
                    ) : null}
                    {(fileTags[node.id] ?? []).map((t) =>
                      tags[t] ? <TagDot key={t} tag={tags[t]} /> : null,
                    )}
                    <span className="explorer-results__count">
                      {list.length}
                    </span>
                  </button>
                </FilePreviewCard>
                {isFolded
                  ? null
                  : list.map((hit) => (
                      <button
                        key={hit.id}
                        type="button"
                        data-result-item
                        data-result-file={node.id}
                        data-testid={`explorer-results-hit-${hit.id}-button`}
                        className="explorer-results__hit"
                        onClick={() => dispatch(openContentHit(hit, query))}
                        title={`${node.name}, line ${hit.line} — open at this match`}
                      >
                        <span className="explorer-results__line">
                          {hit.line}
                        </span>
                        <Snippet hit={hit} />
                      </button>
                    ))}
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}

/** Characters kept before the match, so a narrow sidebar still shows it. */
const LEAD = 12;

/** The hit's line, cut so the match sits near the start, match marked. */
function Snippet({ hit }: { hit: ContentHit }) {
  const cut = Math.max(0, hit.start - LEAD);
  const before =
    (cut > 0 ? "…" : "") + hit.text.slice(cut, hit.start).trimStart();
  return (
    <span className="explorer-results__snippet">
      {before}
      <mark className="explorer-results__match">
        {hit.text.slice(hit.start, hit.end)}
      </mark>
      {hit.text.slice(hit.end)}
    </span>
  );
}
