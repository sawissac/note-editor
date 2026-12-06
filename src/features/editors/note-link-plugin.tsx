import {
  addComposerChild$,
  insertMarkdown$,
  realmPlugin,
  rootEditor$,
  useCellValue,
  usePublisher,
} from "@mdxeditor/editor";
import {
  $getSelection,
  $isRangeSelection,
  $isTextNode,
  COMMAND_PRIORITY_CRITICAL,
  KEY_ARROW_DOWN_COMMAND,
  KEY_ARROW_UP_COMMAND,
  KEY_ENTER_COMMAND,
  KEY_ESCAPE_COMMAND,
  KEY_TAB_COMMAND,
  mergeRegister,
} from "lexical";
import * as React from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/cn";
import { FileIcon } from "@/lib/file-icons";
import { baseNameLength, kindOf } from "@/lib/file-types";
import { fuzzyMatch } from "@/lib/fuzzy";
import { hrefOf } from "@/lib/note-links";
import { useAppSelector } from "@/store";
import type { FsNode } from "@/store/fs-slice";
import { getPath } from "@/store/selectors";

/** Rows the picker lists at most. */
const MAX_ROWS = 8;

/** `[[` then what is being typed, up to the caret. */
const TRIGGER = /\[\[([^[\]\n]{0,80})$/;

type Query = { text: string; left: number; top: number };

/**
 * MDXEditor plugin: typing `[[` opens a picker of the workspace's files;
 * ↑/↓ and Enter (or a click) replace `[[query` with a Markdown link to the
 * pick — `[Plan](/notes/plan.md)` — which `@/lib/note-link-sync` keeps
 * pointing at the file when it moves. Esc closes the picker and keeps the
 * text.
 */
export const noteLinkPlugin = realmPlugin({
  init(realm) {
    realm.pub(addComposerChild$, NoteLinkPicker);
  },
});

function NoteLinkPicker() {
  const editor = useCellValue(rootEditor$);
  const insertMarkdown = usePublisher(insertMarkdown$);
  const nodes = useAppSelector((s) => s.fs.nodes);
  const activeId = useAppSelector((s) => s.tabs.activeId);
  const [query, setQuery] = React.useState<Query | null>(null);
  const [index, setIndex] = React.useState(0);
  const lastText = React.useRef<string | null>(null);

  const rows = React.useMemo(() => {
    if (!query) return [];
    const files = Object.values(nodes).filter(
      (n) => n.type === "file" && n.id !== activeId,
    );
    const term = query.text.trim();
    return files
      .map((node) => {
        const path = getPath(nodes, node.id).join("/");
        const hit = term ? fuzzyMatch(term, path) : { score: -path.length };
        return hit ? { node, path, score: hit.score } : null;
      })
      .filter((r): r is { node: FsNode; path: string; score: number } => !!r)
      .sort((a, b) => b.score - a.score || a.path.localeCompare(b.path))
      .slice(0, MAX_ROWS);
  }, [query, nodes, activeId]);

  // Keep the highlighted row inside the list as it shrinks.
  const current = Math.min(index, Math.max(rows.length - 1, 0));

  /** Swaps `[[query` for a link to `node`. */
  const pick = React.useCallback(
    (node: FsNode) => {
      if (!editor || !query) return;
      const typed = query.text.length + 2;
      editor.update(
        () => {
          const selection = $getSelection();
          if (!$isRangeSelection(selection)) return;
          const anchor = selection.anchor.getNode();
          if (!$isTextNode(anchor)) return;
          const offset = selection.anchor.offset;
          anchor.spliceText(offset - typed, typed, "", true);
        },
        { discrete: true },
      );
      const label =
        kindOf(node.name) === "markdown"
          ? node.name.slice(0, baseNameLength(node.name))
          : node.name;
      const safe = label.replace(/([[\]\\])/g, "\\$1");
      insertMarkdown(`[${safe}](${hrefOf(nodes, node.id)})`);
      setQuery(null);
    },
    [editor, query, insertMarkdown, nodes],
  );

  // Watch the text before the caret for `[[`.
  React.useEffect(() => {
    if (!editor) return;
    return editor.registerUpdateListener(({ editorState }) => {
      editorState.read(() => {
        const selection = $getSelection();
        if (!$isRangeSelection(selection) || !selection.isCollapsed()) {
          setQuery(null);
          return;
        }
        const node = selection.anchor.getNode();
        if (!$isTextNode(node)) {
          setQuery(null);
          return;
        }
        const before = node.getTextContent().slice(0, selection.anchor.offset);
        const match = TRIGGER.exec(before);
        if (!match) {
          setQuery(null);
          return;
        }
        const range = window.getSelection()?.rangeCount
          ? window.getSelection()!.getRangeAt(0).getBoundingClientRect()
          : null;
        if (lastText.current !== match[1]) setIndex(0);
        lastText.current = match[1];
        setQuery((prev) => ({
          text: match[1],
          left: range?.left ?? prev?.left ?? 0,
          top: range ? range.bottom + 4 : (prev?.top ?? 0),
        }));
      });
    });
  }, [editor]);

  // While open, the picker owns ↑ ↓ Enter Tab Esc.
  React.useEffect(() => {
    if (!editor || !query) return;
    const take = (fn: () => void) => (event: KeyboardEvent | null) => {
      event?.preventDefault();
      fn();
      return true;
    };
    return mergeRegister(
      editor.registerCommand(
        KEY_ARROW_DOWN_COMMAND,
        take(() => setIndex((i) => (rows.length ? (i + 1) % rows.length : 0))),
        COMMAND_PRIORITY_CRITICAL,
      ),
      editor.registerCommand(
        KEY_ARROW_UP_COMMAND,
        take(() =>
          setIndex((i) =>
            rows.length ? (i - 1 + rows.length) % rows.length : 0,
          ),
        ),
        COMMAND_PRIORITY_CRITICAL,
      ),
      editor.registerCommand(
        KEY_ENTER_COMMAND,
        (event) => {
          const row = rows[current];
          if (!row) return false;
          event?.preventDefault();
          pick(row.node);
          return true;
        },
        COMMAND_PRIORITY_CRITICAL,
      ),
      editor.registerCommand(
        KEY_TAB_COMMAND,
        (event) => {
          const row = rows[current];
          if (!row) return false;
          event?.preventDefault();
          pick(row.node);
          return true;
        },
        COMMAND_PRIORITY_CRITICAL,
      ),
      editor.registerCommand(
        KEY_ESCAPE_COMMAND,
        take(() => setQuery(null)),
        COMMAND_PRIORITY_CRITICAL,
      ),
    );
  }, [editor, query, rows, current, pick]);

  if (!query) return null;

  return createPortal(
    <div
      className="note-link-picker"
      role="listbox"
      aria-label="Link to a file"
      data-testid="note-link-picker"
      style={{ left: query.left, top: query.top }}
      // Keep the caret in the editor while clicking a row.
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="note-link-picker__title">
        Link to a file{query.text ? ` · “${query.text}”` : ""}
      </div>
      {rows.length ? (
        rows.map((row, i) => (
          <button
            key={row.node.id}
            type="button"
            role="option"
            aria-selected={i === current}
            className={cn(
              "note-link-picker__item",
              i === current && "note-link-picker__item--active",
            )}
            data-testid={`note-link-picker-item-${row.node.id}`}
            onMouseEnter={() => setIndex(i)}
            onClick={() => pick(row.node)}
          >
            <FileIcon name={row.node.name} />
            <span className="note-link-picker__name">{row.node.name}</span>
            <span className="note-link-picker__path">{row.path}</span>
          </button>
        ))
      ) : (
        <div
          className="note-link-picker__empty"
          data-testid="note-link-picker-empty-message"
        >
          No file matches
        </div>
      )}
    </div>,
    document.body,
  );
}
