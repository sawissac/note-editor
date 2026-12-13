import {
  addComposerChild$,
  realmPlugin,
  rootEditor$,
  useCellValue,
} from "@mdxeditor/editor";
import {
  $createRangeSelection,
  $getNodeByKey,
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  $isTextNode,
  $setSelection,
  type ElementNode,
  type LexicalEditor,
  SKIP_DOM_SELECTION_TAG,
  SKIP_SCROLL_INTO_VIEW_TAG,
} from "lexical";
import * as React from "react";

import {
  expandReplacement,
  matchSpans,
  paintRanges,
  revealRect,
  type SearchSource,
} from "@/features/editors/dual-search/core";
import { useSearchSource } from "@/features/editors/dual-search/pane";

/**
 * MDXEditor plugin: makes a Markdown note's rich text searchable — and
 * replaceable — by the dual search bar, through Lexical's own model. A
 * replacement keeps the formatting of the text it lands in, is one undo
 * step, and saves like typing does.
 *
 * Code blocks and table cells are editors of their own nested in the note;
 * the pane's generic DOM source finds text in them (find only).
 */
export const dualSearchPlugin = realmPlugin({
  init(realm) {
    realm.pub(addComposerChild$, LexicalSearchBridge);
  },
});

function LexicalSearchBridge() {
  const editor = useCellValue(rootEditor$);
  const source = React.useMemo(
    () => (editor ? createLexicalSource(editor) : null),
    [editor],
  );
  useSearchSource(source);
  return null;
}

type Match = {
  startKey: string;
  startOffset: number;
  endKey: string;
  endOffset: number;
  text: string;
};

type Piece = { key: string; start: number; length: number };

/** Update tags: rewrite the model without moving the caret or scrolling. */
const QUIET = [SKIP_DOM_SELECTION_TAG, SKIP_SCROLL_INTO_VIEW_TAG];

function createLexicalSource(editor: LexicalEditor): SearchSource {
  let pattern: RegExp | null = null;
  let matches: Match[] = [];
  const owner = {};

  const focused = () => {
    const root = editor.getRootElement();
    return !!root && root.contains(document.activeElement);
  };

  /** Selects `match` and types over it; false if the text moved on. */
  const $rewrite = (match: Match, replacement: string, re: RegExp) => {
    const start = $getNodeByKey(match.startKey);
    const end = $getNodeByKey(match.endKey);
    if (!$isTextNode(start) || !$isTextNode(end)) return false;
    const selection = $createRangeSelection();
    selection.anchor.set(match.startKey, match.startOffset, "text");
    selection.focus.set(match.endKey, match.endOffset, "text");
    if (selection.getTextContent() !== match.text) return false;
    $setSelection(selection);
    selection.insertText(expandReplacement(match.text, re, replacement));
    return true;
  };

  return {
    root: () => editor.getRootElement(),
    find(next) {
      pattern = next;
      matches = next
        ? editor.getEditorState().read(() => scan($getRoot(), next))
        : [];
      return { total: matches.length, replaceable: matches.length };
    },
    paint(current, reveal) {
      const ranges = matches.map((match) => toDomRange(editor, match));
      const currentRange = current === null ? null : ranges[current];
      paintRanges(
        owner,
        ranges.filter((range): range is Range => !!range),
        currentRange ?? null,
      );
      if (!reveal || !currentRange) return;
      const from = currentRange.startContainer.parentElement;
      if (from) {
        revealRect(
          from,
          currentRange.getBoundingClientRect(),
          editor.getRootElement() ?? undefined,
        );
      }
    },
    canReplace: (index) => index < matches.length,
    replace(index, replacement) {
      const match = matches[index];
      const re = pattern;
      if (!match || !re) return false;
      let done = false;
      const keepCaret = focused();
      editor.update(
        () => {
          done = $rewrite(match, replacement, re);
          if (!keepCaret) $setSelection(null);
        },
        { discrete: true, tag: QUIET },
      );
      return done;
    },
    replaceAll(replacement) {
      const re = pattern;
      if (!re || !matches.length) return 0;
      let done = 0;
      const keepCaret = focused();
      const all = [...matches].reverse();
      editor.update(
        () => {
          // Back to front: rewriting a match never moves the ones before it.
          for (const match of all) if ($rewrite(match, replacement, re)) done++;
          if (!keepCaret) $setSelection(null);
        },
        { discrete: true, tag: QUIET },
      );
      return done;
    },
    selectedText() {
      if (!focused()) return "";
      return editor.getEditorState().read(() => {
        const selection = $getSelection();
        return $isRangeSelection(selection) ? selection.getTextContent() : "";
      });
    },
    subscribe(onChange) {
      const off = editor.registerUpdateListener(
        ({ dirtyElements, dirtyLeaves }) => {
          // Caret moves alone change nothing worth re-searching.
          if (dirtyElements.size || dirtyLeaves.size) onChange();
        },
      );
      return () => {
        off();
        paintRanges(owner, [], null);
      };
    },
  };
}

/**
 * Matches in the note's text. Runs of text in one paragraph (across bold,
 * links and the like) are searched as one; line breaks and embedded blocks
 * (images, code, tables) end a run.
 */
function scan(root: ElementNode, pattern: RegExp) {
  const matches: Match[] = [];
  let text = "";
  let pieces: Piece[] = [];
  const flush = () => {
    for (const [start, end] of matchSpans(text, pattern)) {
      const a = locate(pieces, start, false);
      const b = locate(pieces, end, true);
      matches.push({
        startKey: a.key,
        startOffset: a.offset,
        endKey: b.key,
        endOffset: b.offset,
        text: text.slice(start, end),
      });
    }
    text = "";
    pieces = [];
  };
  const walk = (node: ElementNode) => {
    for (const child of node.getChildren()) {
      if ($isTextNode(child)) {
        const value = child.getTextContent();
        pieces.push({
          key: child.getKey(),
          start: text.length,
          length: value.length,
        });
        text += value;
      } else if ($isElementNode(child) && child.isInline()) {
        walk(child);
      } else if ($isElementNode(child)) {
        flush();
        walk(child);
        flush();
      } else {
        flush();
      }
    }
  };
  walk(root);
  flush();
  return matches;
}

function locate(pieces: Piece[], offset: number, end: boolean) {
  for (const piece of pieces) {
    const inside = end
      ? offset > piece.start && offset <= piece.start + piece.length
      : offset >= piece.start && offset < piece.start + piece.length;
    if (inside) return { key: piece.key, offset: offset - piece.start };
  }
  const last = pieces[pieces.length - 1];
  return { key: last.key, offset: last.length };
}

/** The DOM range a match covers, or null if its nodes are not rendered. */
function toDomRange(editor: LexicalEditor, match: Match) {
  const start = firstText(editor.getElementByKey(match.startKey));
  const end = firstText(editor.getElementByKey(match.endKey));
  if (!start || !end) return null;
  try {
    const range = document.createRange();
    range.setStart(start, match.startOffset);
    range.setEnd(end, match.endOffset);
    return range;
  } catch {
    // The DOM is a frame behind the model; the next paint catches up.
    return null;
  }
}

function firstText(el: HTMLElement | null) {
  if (!el) return null;
  return document
    .createTreeWalker(el, NodeFilter.SHOW_TEXT)
    .nextNode() as Text | null;
}
