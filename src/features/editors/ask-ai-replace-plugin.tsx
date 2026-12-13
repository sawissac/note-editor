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
  $getSelection,
  $isElementNode,
  $isRangeSelection,
  $setSelection,
  type RangeSelection,
} from "lexical";
import * as React from "react";

import {
  SELECTION_CAPTURE_EVENT,
  type SelectionCapture,
} from "@/lib/selection-replace";

/**
 * MDXEditor plugin: Ask AI's "Replace selection" for a Markdown note. When
 * text in the note is picked, it keeps the editor's own selection; Replace
 * puts it back and inserts the answer as Markdown, so headings, lists and
 * emphasis in the answer arrive formatted (one undo step).
 *
 * Text inside a code block or a table cell (their own nested editors) is
 * left to the generic replacer in `@/lib/selection-replace`.
 */
export const askAiReplacePlugin = realmPlugin({
  init(realm) {
    realm.pub(addComposerChild$, AskAiReplaceBridge);
  },
});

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
          const stillThere = editor.getEditorState().read(() =>
            [saved.anchor, saved.focus].every((point) => {
              const node = $getNodeByKey(point.key);
              if (!node) return false;
              const size = $isElementNode(node)
                ? node.getChildrenSize()
                : node.getTextContentSize();
              return point.offset <= size;
            }),
          );
          if (!stillThere) return;
          editor.update(() => $setSelection(saved.clone()), {
            discrete: true,
          });
          setActiveEditor(editor);
          insertMarkdown(markdown);
        };
      };
      root.addEventListener(SELECTION_CAPTURE_EVENT, onCapture);
      detach = () =>
        root.removeEventListener(SELECTION_CAPTURE_EVENT, onCapture);
    };
    const unregister = editor.registerRootListener((root) => attach(root));
    return () => {
      unregister();
      detach?.();
    };
  }, [editor, insertMarkdown, setActiveEditor]);

  return null;
}
