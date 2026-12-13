import * as monaco from "monaco-editor";
import * as React from "react";

import {
  expandReplacement,
  matchSpans,
  type SearchSource,
} from "@/features/editors/dual-search/core";
import { useSearchSource } from "@/features/editors/dual-search/pane";

/**
 * Makes a Monaco editor (code, text, CSV raw, SQL, …) searchable and
 * replaceable by the dual search bar. Monaco renders only the lines in
 * view, so this searches the whole model and paints with decorations
 * (marked in the scrollbar too). Replacements are undoable edits.
 *
 * Pass null until the editor has mounted.
 */
export function useMonacoSearchSource(
  editor: monaco.editor.IStandaloneCodeEditor | null,
) {
  const source = React.useMemo(
    () => (editor ? createMonacoSource(editor) : null),
    [editor],
  );
  useSearchSource(source);
}

const MARK = "dual-search-mark";
const MARK_CURRENT = "dual-search-mark dual-search-mark--current";

function createMonacoSource(
  editor: monaco.editor.IStandaloneCodeEditor,
): SearchSource {
  let pattern: RegExp | null = null;
  let spans: [number, number][] = [];
  const painted = editor.createDecorationsCollection();
  const readOnly = () =>
    editor.getOption(monaco.editor.EditorOption.readOnly) ?? false;
  const toRange = (model: monaco.editor.ITextModel, [a, b]: [number, number]) =>
    monaco.Range.fromPositions(model.getPositionAt(a), model.getPositionAt(b));

  const edit = (
    model: monaco.editor.ITextModel,
    targets: [number, number][],
    replacement: string,
    re: RegExp,
  ) => {
    const value = model.getValue();
    editor.pushUndoStop();
    editor.executeEdits(
      "dual-search",
      targets.map((span) => ({
        range: toRange(model, span),
        text: expandReplacement(value.slice(span[0], span[1]), re, replacement),
      })),
    );
    editor.pushUndoStop();
  };

  return {
    root: () => editor.getContainerDomNode(),
    find(next) {
      pattern = next;
      const model = editor.getModel();
      spans = model && next ? matchSpans(model.getValue(), next) : [];
      const replaceable = readOnly() ? 0 : spans.length;
      return { total: spans.length, replaceable };
    },
    paint(current, reveal) {
      const model = editor.getModel();
      if (!model) return;
      // The scrollbar mark is canvas-drawn: it needs the colour itself.
      const ruler =
        getComputedStyle(document.documentElement)
          .getPropertyValue("--app-warn")
          .trim() || "#b7791f";
      painted.set(
        spans.map((span, i) => ({
          range: toRange(model, span),
          options: {
            inlineClassName: i === current ? MARK_CURRENT : MARK,
            stickiness:
              monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges,
            overviewRuler: {
              color: ruler,
              position: monaco.editor.OverviewRulerLane.Center,
            },
          },
        })),
      );
      if (reveal && current !== null && spans[current]) {
        editor.revealRangeInCenterIfOutsideViewport(
          toRange(model, spans[current]),
          monaco.editor.ScrollType.Smooth,
        );
      }
    },
    canReplace: (index) => index < spans.length && !readOnly(),
    replace(index, replacement) {
      const model = editor.getModel();
      const span = spans[index];
      if (!model || !span || !pattern || readOnly()) return false;
      edit(model, [span], replacement, pattern);
      return true;
    },
    replaceAll(replacement) {
      const model = editor.getModel();
      if (!model || !pattern || !spans.length || readOnly()) return 0;
      edit(model, spans, replacement, pattern);
      return spans.length;
    },
    selectedText() {
      if (!editor.hasTextFocus()) return "";
      const model = editor.getModel();
      const selection = editor.getSelection();
      return model && selection ? model.getValueInRange(selection) : "";
    },
    subscribe(onChange) {
      const subs = [
        editor.onDidChangeModelContent(onChange),
        editor.onDidChangeModel(onChange),
      ];
      return () => {
        for (const sub of subs) sub.dispose();
        painted.clear();
      };
    },
  };
}
