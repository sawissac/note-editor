import {
  activeEditor$,
  addComposerChild$,
  insertMarkdown$,
  realmPlugin,
  rootEditor$,
  useCellValue,
  usePublisher,
} from "@mdxeditor/editor";
import {
  $getNodeByKey,
  $getRoot,
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  $setSelection,
  type RangeSelection,
} from "lexical";
import * as React from "react";

import { INSERT_CAPTURE_EVENT, offerInsert } from "@/lib/ask-ai";
import { normalizeMath } from "@/lib/markdown-math";
import {
  SELECTION_CAPTURE_EVENT,
  type SelectionCapture,
} from "@/lib/selection-replace";

/**
 * MDXEditor plugin: Ask AI's "Replace selection" for a Markdown note. When
 * text in the note is picked, it keeps the editor's own selection; Replace
 * puts it back and inserts the answer as Markdown, so headings, lists and
 * emphasis in the answer arrive formatted (one undo step). Math written as
 * `\(…\)` or `\[…\]` arrives as `$…$` formulas.
 *
 * Text inside a code block or a table cell (their own nested editors) is
 * left to the generic replacer in `@/lib/selection-replace`.
 *
 * Ask AI on the whole note gets "Insert" from here too
 * (`INSERT_CAPTURE_EVENT`): the answer goes in as Markdown at the note's
 * last cursor, or at the end when the note was never clicked into.
 */
export const askAiReplacePlugin = realmPlugin({
  init(realm) {
    realm.pub(addComposerChild$, AskAiReplaceBridge);
  },
});

/** Whether both ends of `sel` still point at nodes that hold them. */
function stillThere(sel: RangeSelection) {
  return [sel.anchor, sel.focus].every((point) => {
    const node = $getNodeByKey(point.key);
    if (!node) return false;
    const size = $isElementNode(node)
      ? node.getChildrenSize()
      : node.getTextContentSize();
    return point.offset <= size;
  });
}

function AskAiReplaceBridge() {
  const editor = useCellValue(rootEditor$);
  const insertMarkdown = usePublisher(insertMarkdown$);
  const setActiveEditor = usePublisher(activeEditor$);

  React.useEffect(() => {
    if (!editor) return;
    let detach: (() => void) | undefined;
    const attach = (root: HTMLElement | null) => {
      detach?.();
      detach = undefined;
      if (!root) return;
      const onCapture = (e: Event) => {
        const target = e.target instanceof Element ? e.target : null;
        // Only the note's own text; nested editors go the generic way.
        if (target?.closest("[contenteditable]") !== root) return;
        const detail = (e as CustomEvent<SelectionCapture>).detail;
        detail.handled = true;
        const saved = editor
          .getEditorState()
          .read((): RangeSelection | null => {
            const sel = $getSelection();
            return $isRangeSelection(sel) && !sel.isCollapsed()
              ? sel.clone()
              : null;
          });
        if (!saved) return;
        detail.replace = (markdown) => {
          // The picked text may have been edited away since.
          if (!editor.getEditorState().read(() => stillThere(saved))) return;
          editor.update(() => $setSelection(saved.clone()), {
            discrete: true,
          });
          setActiveEditor(editor);
          insertMarkdown(normalizeMath(markdown));
        };
      };
      // Ask AI on the whole note: the cursor as it was when the panel opened
      // (the last one the note had, as clicking the AI button may clear it).
      const onInsertCapture = (e: Event) => {
        const cursor = lastCursor;
        offerInsert(e, root, focusedAt, (markdown) => {
          editor.update(
            () => {
              if (focusedAt && cursor && stillThere(cursor))
                $setSelection(cursor.clone());
              else $getRoot().selectEnd();
            },
            { discrete: true },
          );
          setActiveEditor(editor);
          insertMarkdown(normalizeMath(markdown));
        });
      };
      let lastCursor: RangeSelection | null = null;
      const stopTracking = editor.registerUpdateListener(({ editorState }) => {
        const at = editorState.read((): RangeSelection | null => {
          const sel = $getSelection();
          if (!$isRangeSelection(sel)) return null;
          // A selection: insert after it, not over it.
          const end = sel.isBackward() ? sel.anchor : sel.focus;
          const point = sel.clone();
          point.anchor.set(end.key, end.offset, end.type);
          point.focus.set(end.key, end.offset, end.type);
          return point;
        });
        if (at) lastCursor = at;
      });
      let focusedAt = root.contains(document.activeElement)
        ? performance.now()
        : 0;
      const onFocus = () => {
        focusedAt = performance.now();
      };
      root.addEventListener(SELECTION_CAPTURE_EVENT, onCapture);
      root.addEventListener("focusin", onFocus);
      window.addEventListener(INSERT_CAPTURE_EVENT, onInsertCapture);
      detach = () => {
        root.removeEventListener(SELECTION_CAPTURE_EVENT, onCapture);
        root.removeEventListener("focusin", onFocus);
        window.removeEventListener(INSERT_CAPTURE_EVENT, onInsertCapture);
        stopTracking();
      };
    };
    const unregister = editor.registerRootListener((root) => attach(root));
    return () => {
      unregister();
      detach?.();
    };
  }, [editor, insertMarkdown, setActiveEditor]);

  return null;
}
