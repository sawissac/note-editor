/**
 * "Replace selection" for text picked outside the code editors (which
 * report their own replacer, see `@/lib/ask-ai`): a `<textarea>`, a rich
 * text editor, or any other editable surface. Each replacer is made when
 * the text is picked and keeps where it was, so the answer still lands
 * there after focus has moved to the Ask AI panel.
 */

/**
 * DOM event fired (bubbling) from the start of a picked DOM range. An editor
 * with its own model (the Markdown editor) answers by setting `handled`, and
 * `replace` when it can swap that range itself; otherwise a generic
 * replacer is used.
 */
export const SELECTION_CAPTURE_EVENT = "app:selection-capture";

/** `detail` of {@link SELECTION_CAPTURE_EVENT}. */
export type SelectionCapture = {
  /** The picked text, as the DOM reports it. */
  text: string;
  /** Set by an editor that owns this range, whether or not it can replace. */
  handled: boolean;
  replace?: (text: string) => void;
};

/**
 * Types `text` over the current selection the way a keystroke would, so
 * the host editor sees an ordinary input (and one undo step). Falls back
 * to `fallback` where `insertText` is not supported.
 */
function typeOver(text: string, fallback: () => void) {
  let done = false;
  try {
    done = document.execCommand("insertText", false, text);
  } catch {
    done = false;
  }
  if (!done) fallback();
}

/**
 * A replacer for `field`'s text between `start` and `end`. If the text
 * there has changed since, the picked text is looked for again; when it is
 * gone, nothing happens. After a replace the range covers the new text,
 * so a follow-up answer replaces the previous one.
 */
export function textFieldReplacer(
  field: HTMLTextAreaElement,
  start: number,
  end: number,
) {
  let from = start;
  let current = field.value.slice(start, end);
  return (next: string) => {
    if (!field.isConnected) return;
    if (field.value.slice(from, from + current.length) !== current) {
      const at = field.value.indexOf(current);
      if (at < 0) return;
      from = at;
    }
    const to = from + current.length;
    field.focus();
    field.setSelectionRange(from, to);
    typeOver(next, () => {
      field.setRangeText(next, from, to, "end");
      // A controlled React field only hears about it through `input`.
      field.dispatchEvent(new Event("input", { bubbles: true }));
    });
    current = next;
  };
}

/**
 * The editable host of `range` (`contenteditable`), or null when the
 * range is in read-only text (a PDF page, a document preview…).
 */
function editableHost(range: Range) {
  const node = range.startContainer;
  const el = node instanceof HTMLElement ? node : node.parentElement;
  if (!el?.isContentEditable) return null;
  let host = el;
  while (host.parentElement?.isContentEditable) host = host.parentElement;
  return host;
}

/**
 * A replacer for a picked DOM `range`: the owning editor's own one when it
 * offers it, else typing over the range in its `contenteditable` host.
 * Undefined for read-only text.
 */
export function rangeReplacer(range: Range, text: string) {
  const start = range.startContainer;
  const target = start instanceof Element ? start : start.parentElement;
  if (!target) return undefined;
  const detail: SelectionCapture = { text, handled: false };
  target.dispatchEvent(
    new CustomEvent(SELECTION_CAPTURE_EVENT, { bubbles: true, detail }),
  );
  if (detail.handled) return detail.replace;

  const host = editableHost(range);
  if (!host) return undefined;
  const saved = range.cloneRange();
  return (next: string) => {
    if (!host.isConnected || !saved.startContainer.isConnected) return;
    host.focus();
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(saved);
    typeOver(next, () => {
      saved.deleteContents();
      saved.insertNode(document.createTextNode(next));
      host.dispatchEvent(new Event("input", { bubbles: true }));
    });
  };
}
