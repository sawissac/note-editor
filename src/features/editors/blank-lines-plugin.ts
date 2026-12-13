import {
  addExportVisitor$,
  addImportVisitor$,
  type LexicalExportVisitor,
  type MdastImportVisitor,
  realmPlugin,
} from "@mdxeditor/editor";
import {
  $createParagraphNode,
  $isParagraphNode,
  $isRootNode,
  type LexicalNode,
  type ParagraphNode,
} from "lexical";

/**
 * MDXEditor plugin: blank lines survive a save and reopen.
 *
 * Markdown has no empty paragraph — blank lines only separate blocks — so
 * MDXEditor writes an empty paragraph (Enter on an empty line) as nothing,
 * and its output is trimmed. The note then reopens without the lines the
 * user added. Here each empty top-level paragraph is written as `&nbsp;`,
 * the usual Markdown spelling of a blank line (other renderers show it as
 * one too), and read back as an empty paragraph.
 *
 * The editor always keeps one empty paragraph at the end for the caret.
 * That one is not written, and is added back on load, so opening a note
 * never changes its file.
 */
export const blankLinesPlugin = realmPlugin({
  init(realm) {
    realm.pubIn({
      [addImportVisitor$]: [
        MdastBlankParagraphVisitor,
        MdastRootTrailingVisitor,
      ] as MdastImportVisitor<never>[],
      [addExportVisitor$]: LexicalBlankParagraphVisitor,
    });
  },
});

/** How a blank line is written in the file. */
const BLANK_LINE = "&nbsp;";
/** What `&nbsp;` (or `&#xA0;`, or a bare U+00A0) parses to. */
const NBSP = " ";

/** The few mdast shapes these visitors look at. */
interface MdNode {
  type: string;
  value?: string;
  children?: MdNode[];
}

function isEmptyRootParagraph(node: LexicalNode): node is ParagraphNode {
  return (
    $isParagraphNode(node) &&
    node.getChildrenSize() === 0 &&
    $isRootNode(node.getParent())
  );
}

const LexicalBlankParagraphVisitor: LexicalExportVisitor<ParagraphNode, never> =
  {
    priority: 100,
    testLexicalNode: isEmptyRootParagraph,
    visitLexicalNode({ lexicalNode, mdastParent, actions }) {
      // The caret line at the very end is implied, not stored.
      if (lexicalNode.getNextSibling() === null) return;
      actions.appendToParent(mdastParent, {
        type: "paragraph",
        children: [{ type: "html", value: BLANK_LINE }],
      } as never);
    },
  };

const MdastBlankParagraphVisitor: MdastImportVisitor<never> = {
  priority: 100,
  testNode: (node) => {
    const md = node as MdNode;
    const only = md.children?.length === 1 ? md.children[0] : undefined;
    return (
      md.type === "paragraph" && only?.type === "text" && only.value === NBSP
    );
  },
  visitNode({ lexicalParent, actions }) {
    // Only top-level blank lines are ours; a list item or table cell keeps
    // whatever the core makes of it.
    if (!$isRootNode(lexicalParent)) {
      actions.nextVisitor();
      return;
    }
    lexicalParent.append($createParagraphNode());
  },
};

/**
 * Root import: the core adds an empty paragraph after a note that ends in
 * a heading, list, code block…; this adds it after one ending in a
 * paragraph too, so the unwritten caret line is always there to restore.
 */
const MdastRootTrailingVisitor: MdastImportVisitor<never> = {
  priority: 100,
  testNode: "root",
  visitNode({ mdastNode, lexicalParent, actions }) {
    const root = mdastNode as MdNode;
    actions.visitChildren(mdastNode as never, lexicalParent);
    // Inserting Markdown into a note imports into a stand-in, not the root.
    if (!$isRootNode(lexicalParent)) return;
    const last = root.children?.at(-1);
    const coreAddedOne = last?.type === "paragraph" && !last.children?.length;
    if (!coreAddedOne) lexicalParent.append($createParagraphNode());
  },
};
