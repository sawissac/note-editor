import {
  addComposerChild$,
  realmPlugin,
  rootEditor$,
  useCellValue,
} from "@mdxeditor/editor";
import {
  $addUpdateTag,
  $createRangeSelection,
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  $isTextNode,
  $setSelection,
  type LexicalEditor,
  type LexicalNode,
  type PointType,
  SKIP_SCROLL_INTO_VIEW_TAG,
} from "lexical";
import * as React from "react";

import { canTakeFocus, createPlaceStore } from "@/lib/editor-place";

/**
 * MDXEditor plugin: a note opens again where it was left. Its scroll position
 * always comes back; the caret does too when the note was being edited and the
 * focus is free (see {@link canTakeFocus}).
 */
export const notePlacePlugin = realmPlugin<{ fileId: string }>({
  init(realm, params) {
    const fileId = params?.fileId;
    if (!fileId) return;
    realm.pub(addComposerChild$, () => <NotePlaceBridge fileId={fileId} />);
  },
});

/**
 * One end of the selection, by position in the tree: node keys are new each
 * time a note is opened, child indexes are not.
 */
type CaretPoint = { path: number[]; offset: number; type: "text" | "element" };
type Caret = { anchor: CaretPoint; focus: CaretPoint };

type NotePlace = {
  top: number;
  caret: Caret | null;
  /** The note had the focus at some point, so it was being edited. */
  edited: boolean;
};

const places = createPlaceStore<NotePlace>();

/** How long a note may take to grow tall enough for its old scroll position. */
const SETTLE_MS = 1500;

function toCaretPoint(point: PointType): CaretPoint {
  const path: number[] = [];
  let node: LexicalNode = point.getNode();
  for (
    let parent = node.getParent();
    parent !== null;
    parent = node.getParent()
  ) {
    path.unshift(node.getIndexWithinParent());
    node = parent;
  }
  return { path, offset: point.offset, type: point.type };
}

function readCaret(editor: LexicalEditor): Caret | null {
  return editor.getEditorState().read(() => {
    const sel = $getSelection();
    if (!$isRangeSelection(sel)) return null;
    return { anchor: toCaretPoint(sel.anchor), focus: toCaretPoint(sel.focus) };
  });
}

/** Points `target` at `saved`; false when the note no longer has that spot. */
function $moveTo(target: PointType, saved: CaretPoint): boolean {
  let node: LexicalNode | null = $getRoot();
  for (const index of saved.path) {
    node = $isElementNode(node) ? node.getChildAtIndex(index) : null;
  }
  const size =
    saved.type === "text"
      ? $isTextNode(node) && node.getTextContentSize()
      : $isElementNode(node) && node.getChildrenSize();
  if (!node || size === false || saved.offset > size) return false;
  target.set(node.getKey(), saved.offset, saved.type);
  return true;
}

/** Focuses the note with its caret back in place, without scrolling to it. */
function restoreCaret(editor: LexicalEditor, root: HTMLElement, caret: Caret) {
  root.focus({ preventScroll: true });
  editor.update(
    () => {
      $addUpdateTag(SKIP_SCROLL_INTO_VIEW_TAG);
      const sel = $createRangeSelection();
      if ($moveTo(sel.anchor, caret.anchor) && $moveTo(sel.focus, caret.focus))
        $setSelection(sel);
    },
    { discrete: true },
  );
}

function scrollerOf(el: HTMLElement): HTMLElement | null {
  for (let up = el.parentElement; up; up = up.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(up).overflowY)) return up;
  }
  return null;
}

/**
 * Scrolls to `top`, again each time the note grows (images, formulas) until
 * it gets there, the user scrolls, or {@link SETTLE_MS} pass. Calls `onDone`
 * once, and returns a function that gives up early (without calling it).
 */
function restoreScroll(
  root: HTMLElement,
  scroller: HTMLElement,
  top: number,
  onDone: () => void,
) {
  let last = scroller.scrollTop;
  const stop = () => {
    observer.disconnect();
    clearTimeout(timer);
    scroller.removeEventListener("wheel", finish);
    scroller.removeEventListener("pointerdown", finish);
    scroller.removeEventListener("keydown", finish);
  };
  const finish = () => {
    stop();
    onDone();
  };
  const apply = () => {
    // Moved by something else, e.g. a jump to a search hit: leave it there.
    if (Math.abs(scroller.scrollTop - last) > 1) return finish();
    scroller.scrollTop = top;
    last = scroller.scrollTop;
    if (last >= top - 1) finish();
  };
  const observer = new ResizeObserver(apply);
  const timer = setTimeout(finish, SETTLE_MS);
  scroller.addEventListener("wheel", finish, { passive: true });
  scroller.addEventListener("pointerdown", finish);
  scroller.addEventListener("keydown", finish);
  observer.observe(root);
  apply();
  return stop;
}

function NotePlaceBridge({ fileId }: { fileId: string }) {
  const editor = useCellValue(rootEditor$);

  // A layout effect: its cleanup runs while the note is still in the page, so
  // the scroll position can be read.
  React.useLayoutEffect(() => {
    if (!editor) return;
    let leave: (() => void) | undefined;

    const enter = (root: HTMLElement) => {
      const place = places.recall(fileId);
      const scroller = scrollerOf(root);
      let edited = place?.edited ?? false;
      const onFocus = () => {
        edited = true;
      };
      root.addEventListener("focusin", onFocus);

      let stopScroll: (() => void) | undefined;
      if (place?.top && scroller) {
        let done = false;
        const stop = restoreScroll(root, scroller, place.top, () => {
          done = true;
          stopScroll = undefined;
        });
        if (!done) stopScroll = stop;
      }
      // Next frame: Lexical can't commit from inside a React effect.
      const caret = place?.edited ? place.caret : null;
      let frame = 0;
      if (caret) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          if (canTakeFocus()) restoreCaret(editor, root, caret);
        });
      }

      leave = () => {
        leave = undefined;
        root.removeEventListener("focusin", onFocus);
        // Left before it was back in place: the old place still stands.
        const unsettled = stopScroll !== undefined || frame !== 0;
        stopScroll?.();
        cancelAnimationFrame(frame);
        // `offsetParent`: null while the source or diff view covers the text.
        if (unsettled || !scroller || root.offsetParent === null) return;
        places.remember(fileId, {
          top: scroller.scrollTop,
          caret: readCaret(editor) ?? place?.caret ?? null,
          edited,
        });
      };
    };

    const unregister = editor.registerRootListener((root) => {
      leave?.();
      if (root) enter(root);
    });
    return () => {
      leave?.();
      unregister();
    };
  }, [editor, fileId]);

  return null;
}
