import * as React from "react";

import { rangeReplacer, textFieldReplacer } from "@/lib/selection-replace";

type Caret =
  | { kind: "field"; field: HTMLTextAreaElement; at: number }
  | { kind: "range"; range: Range };

/** An editable `<textarea>` (not Monaco's hidden input) inside `root`. */
function editableField(root: HTMLElement, el: Element | null) {
  return el instanceof HTMLTextAreaElement &&
    root.contains(el) &&
    !el.readOnly &&
    !el.disabled &&
    !el.closest(".monaco-editor")
    ? el
    : null;
}

/** `text` padded onto lines of its own when the caret sits mid-line. */
function onOwnLines(text: string, before: string, after: string) {
  const body = text.replace(/\n+$/, "");
  return `${before && !before.endsWith("\n") ? "\n" : ""}${body}${after && !after.startsWith("\n") ? "\n" : ""}`;
}

/**
 * Where the caret last was in an editable surface inside `containerRef` (a
 * `<textarea>` or a `contenteditable`), kept after focus moves on, so Ask AI
 * on the whole file can still put its answer there ("Insert"). The fallback
 * for editors that do not answer `INSERT_CAPTURE_EVENT` themselves.
 *
 * Returns a function that makes an inserter for that caret, or `undefined`
 * when there is none (nothing editable was ever clicked into).
 */
export function useLastCaret(
  containerRef: React.RefObject<HTMLElement | null>,
) {
  const caret = React.useRef<Caret | null>(null);

  React.useEffect(() => {
    const onChange = () => {
      const root = containerRef.current;
      if (!root) return;
      const field = editableField(root, document.activeElement);
      if (field) {
        caret.current = { kind: "field", field, at: field.selectionEnd };
        return;
      }
      const sel = window.getSelection();
      if (!sel?.rangeCount) return;
      const range = sel.getRangeAt(0);
      const start = range.startContainer;
      const el = start instanceof HTMLElement ? start : start.parentElement;
      if (!el || !root.contains(el) || !el.isContentEditable) return;
      if (el.closest(".monaco-editor")) return;
      const end = range.cloneRange();
      end.collapse(false);
      caret.current = { kind: "range", range: end };
    };
    document.addEventListener("selectionchange", onChange);
    return () => document.removeEventListener("selectionchange", onChange);
  }, [containerRef]);

  return React.useCallback((): ((text: string) => void) | undefined => {
    const at = caret.current;
    if (!at) return undefined;
    if (at.kind === "field") {
      const { field } = at;
      if (!field.isConnected) return undefined;
      const pos = Math.min(at.at, field.value.length);
      const put = textFieldReplacer(field, pos, pos);
      return (text) =>
        put(
          onOwnLines(text, field.value.slice(0, pos), field.value.slice(pos)),
        );
    }
    if (!at.range.startContainer.isConnected) return undefined;
    return rangeReplacer(at.range, "");
  }, []);
}
