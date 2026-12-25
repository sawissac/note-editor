import { EditorView } from "@codemirror/view";
import { fromMarkdown } from "mdast-util-from-markdown";
import { frontmatterFromMarkdown } from "mdast-util-frontmatter";
import { gfmTableFromMarkdown } from "mdast-util-gfm-table";
import { frontmatter } from "micromark-extension-frontmatter";
import { gfmTable } from "micromark-extension-gfm-table";
import * as React from "react";

import { publishCursor } from "@/lib/editor-cursor";
import { mathReader, mathSyntax } from "@/lib/markdown-math";

/** Top-level nodes of a parsed note. */
type Blocks = ReturnType<typeof fromMarkdown>["children"];

/** Where the caret is in the Markdown source (1-based). */
type SourcePoint = { line: number; column: number };

/** Elements that are one source line each (a table row, not its cells). */
const LINE_ELEMENTS = "p, li, h1, h2, h3, h4, h5, h6, pre, tr";

/** Top-level blocks of `markdown`, parsed the way the editor reads it. */
function parseBlocks(markdown: string): Blocks {
  try {
    return fromMarkdown(markdown, {
      extensions: [frontmatter(["yaml", "toml"]), gfmTable(), mathSyntax],
      mdastExtensions: [
        frontmatterFromMarkdown(["yaml", "toml"]),
        gfmTableFromMarkdown(),
        mathReader,
      ],
    }).children;
  } catch {
    return [];
  }
}

/** 1-based line / column of `offset` in `text`. */
function pointAt(text: string, offset: number): SourcePoint {
  let line = 1;
  let lineStart = 0;
  for (let i = 0; i < offset && i < text.length; i++) {
    if (text.charCodeAt(i) === 10) {
      line++;
      lineStart = i + 1;
    }
  }
  return { line, column: offset - lineStart + 1 };
}

/** True when `node`'s text is typed text, not a widget's (math, images). */
function isEditableText(node: Node) {
  const owner = node.parentElement?.closest("[contenteditable]");
  return owner?.getAttribute("contenteditable") === "true";
}

/** The source line `node` sits on inside its block (row, item, paragraph). */
function lineElementOf(node: Node, block: Element) {
  const el = node instanceof Element ? node : node.parentElement;
  const line = el?.closest("tr") ?? el?.closest(LINE_ELEMENTS);
  return line && block.contains(line) ? line : block;
}

/**
 * The block's typed text before the caret, with `\n` where it moves to a
 * new line element (list item, table row, `<br>`), and the first character
 * after the caret on the caret's own line ("" when there is none).
 */
function textAroundCaret(block: Element, anchor: Node, offset: number) {
  const caret = document.createRange();
  caret.setStart(block, 0);
  caret.setEnd(anchor, offset);
  const caretLine = lineElementOf(anchor, block);
  const walker = document.createTreeWalker(
    block,
    NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
  );
  let before = "";
  let after = "";
  let line: Element | null = null;
  let past = false;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const inside = node === anchor || caret.intersectsNode(node);
    if (!past && !inside) past = true;
    if (node instanceof HTMLBRElement) {
      if (past) break;
      before += "\n";
      continue;
    }
    if (node.nodeType !== Node.TEXT_NODE || !isEditableText(node)) continue;
    const here = lineElementOf(node, block);
    if (past) {
      if (here !== caretLine) break;
      const text = node === anchor ? "" : (node.textContent ?? "");
      if (text) {
        after = text[0];
        break;
      }
      continue;
    }
    if (line && here !== line) before += "\n";
    line = here;
    const text = node.textContent ?? "";
    if (node === anchor) {
      before += text.slice(0, offset);
      after = text[offset] ?? "";
      if (after) break;
      past = true;
    } else before += text;
  }
  // The caret on an empty line element further down (a new list item).
  if (line && caretLine !== line) before += "\n";
  return { before, after };
}

/**
 * Follow `typed` through `source` from `start`, skipping the Markdown
 * around it (`**`, `- `, `|`, link targets): each typed character moves to
 * its next occurrence; a typed `\n` means "on a later line". Characters the
 * source does not have (widgets, `&nbsp;`) are skipped. Then step to the
 * first character after the caret, when it sits on the same line, so a
 * caret at the start of `# Title` lands after the `# `.
 */
function caretOffset(
  source: string,
  start: number,
  end: number,
  typed: string,
  next: string,
) {
  let pos = start;
  // Line breaks typed since the last matched character: the next one has
  // to sit at least this many source lines further down.
  let newLines = 0;
  const lineStartAfter = (from: number) => {
    let i = from;
    for (let n = 0; n < newLines; n++) {
      const nl = source.indexOf("\n", i);
      if (nl === -1 || nl >= end) return -1;
      i = nl + 1;
    }
    return i;
  };
  const find = (ch: string, from: number) => {
    const i = lineStartAfter(from);
    if (i === -1) return -1;
    const hit = source.indexOf(ch, i);
    return hit === -1 || hit >= end ? -1 : hit;
  };
  for (const ch of typed) {
    if (ch === "\n") {
      newLines++;
      continue;
    }
    const hit = find(ch, pos);
    if (hit === -1) continue;
    pos = hit + 1;
    newLines = 0;
  }
  if (newLines) {
    // Caret on a line with nothing typed before it yet.
    const hit = next ? find(next, pos) : -1;
    if (hit !== -1) return hit;
    // An empty line element ("- " of a new item): after its markup, at
    // the end of that source line.
    const i = lineStartAfter(pos);
    if (i === -1) return pos;
    const nl = source.indexOf("\n", i);
    return nl === -1 || nl > end ? end : nl;
  }
  if (next) {
    const hit = find(next, pos);
    if (hit !== -1 && !source.slice(pos, hit).includes("\n")) return hit;
  }
  return pos;
}

/** CodeMirror's caret, as a line index (0-based) and column, plus selection. */
function codeMirrorCaret(el: Element) {
  const view = EditorView.findFromDOM(el as HTMLElement);
  if (!view) return null;
  const { main } = view.state.selection;
  const line = view.state.doc.lineAt(main.head);
  return {
    lineIndex: line.number - 1,
    column: main.head - line.from + 1,
    selected: main.to - main.from,
  };
}

/**
 * Publishes the caret of a Markdown note as source Ln / Col (and selected
 * characters) to the status bar (`@/lib/editor-cursor`).
 *
 * Source / diff view: straight from its CodeMirror. Rich text: the caret's
 * top-level block is matched to the same block of the parsed source (mdast
 * positions), the typed text before the caret is followed through that
 * block's Markdown to land on a source line and column. A code block's
 * caret comes from its own CodeMirror, offset by the fence line.
 */
export function useMarkdownCursor(
  rootRef: React.RefObject<HTMLElement | null>,
  markdownRef: React.RefObject<string>,
  fileId: string | undefined,
) {
  React.useEffect(() => {
    if (!fileId) return;
    let parsed: { text: string; blocks: Blocks } | null = null;
    const blocksOf = (text: string) => {
      if (parsed?.text !== text) parsed = { text, blocks: parseBlocks(text) };
      return parsed.blocks;
    };

    const report = () => {
      const root = rootRef.current;
      const sel = document.getSelection();
      const anchor = sel?.focusNode;
      if (!root || !sel || !anchor || !root.contains(anchor)) return;
      const anchorEl =
        anchor instanceof Element ? anchor : anchor.parentElement;
      const content = root.querySelector(".md-content");
      const cm = anchorEl?.closest(".cm-editor");

      // Source / diff view: the whole note is the CodeMirror document.
      if (cm && !content?.contains(cm)) {
        const caret = codeMirrorCaret(cm);
        if (caret)
          publishCursor(fileId, {
            line: caret.lineIndex + 1,
            column: caret.column,
            selected: caret.selected,
          });
        return;
      }
      if (!content?.contains(anchor)) return;

      let block: Element | null = anchorEl;
      while (block && block.parentElement !== content)
        block = block.parentElement;
      if (!block) return;
      const index = Array.prototype.indexOf.call(content.children, block);
      const text = markdownRef.current ?? "";
      const blocks = blocksOf(text);
      const node = blocks[index];
      const selected = sel.toString().length;

      if (!node?.position) {
        // A block the parse does not have (a fresh trailing paragraph).
        publishCursor(fileId, {
          line: pointAt(text, text.length).line + 1,
          column: 1,
          selected,
        });
        return;
      }
      const { start, end } = node.position;
      if (cm) {
        // Code block: its CodeMirror, below the opening fence.
        const caret = codeMirrorCaret(cm);
        if (caret) {
          publishCursor(fileId, {
            line: start.line + 1 + caret.lineIndex,
            column: caret.column,
            selected: caret.selected,
          });
          return;
        }
      }
      const { before, after } = textAroundCaret(block, anchor, sel.focusOffset);
      const offset = caretOffset(
        text,
        start.offset ?? 0,
        end.offset ?? text.length,
        before,
        after,
      );
      publishCursor(fileId, { ...pointAt(text, offset), selected });
    };

    let frame = 0;
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(report);
    };
    document.addEventListener("selectionchange", schedule);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("selectionchange", schedule);
      publishCursor(fileId, null);
    };
  }, [rootRef, markdownRef, fileId]);
}
