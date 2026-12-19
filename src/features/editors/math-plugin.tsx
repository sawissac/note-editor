import "@/styles/inline-math.css";

import { registerMarkdownShortcuts, type TextMatchTransformer } from "@lexical/markdown";
import {
  $createCodeBlockNode,
  $isCodeBlockNode,
  addExportVisitor$,
  addImportVisitor$,
  addLexicalNode$,
  addMdastExtension$,
  addSyntaxExtension$,
  addToMarkdownExtension$,
  createRootEditorSubscription$,
  type LexicalExportVisitor,
  type MdastImportVisitor,
  realmPlugin,
} from "@mdxeditor/editor";
import {
  $getNodeByKey,
  DecoratorNode,
  type EditorConfig,
  type LexicalEditor,
  type LexicalNode,
  type NodeKey,
  type SerializedLexicalNode,
  type Spread,
} from "lexical";
import type { InlineMath, Math as MathBlock } from "mdast-util-math";
import * as React from "react";

import { TexView } from "@/components/tex-view";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/cn";
import {
  inlineMathNode,
  mathReader,
  mathSyntax,
  mathWriter,
  TYPED_MATH,
} from "@/lib/markdown-math";

/** Marks a ```math block that came from `$$` lines, so it is saved as such. */
const DOLLAR_BLOCK = "$$";

/**
 * MDXEditor plugin: LaTeX math in notes. `$…$` in a sentence and `$$…$$`
 * are typeset in place (click one to edit its LaTeX); a block between `$$`
 * lines opens as a math block, like a ```math fence. Typing the closing `$`
 * of `$x^2$` turns it into a formula. The note is saved in the same form,
 * so GitHub, Obsidian and Typora read it too. Prices stay text: see
 * `@/lib/markdown-math` for the rules.
 */
export const mathPlugin = realmPlugin({
  init(realm) {
    realm.pubIn({
      [addSyntaxExtension$]: mathSyntax,
      [addMdastExtension$]: mathReader,
      [addToMarkdownExtension$]: mathWriter,
      [addLexicalNode$]: InlineMathNode,
      [addImportVisitor$]: [
        MdastInlineMathVisitor,
        MdastMathVisitor,
      ] as MdastImportVisitor<never>[],
      [addExportVisitor$]: [
        LexicalInlineMathVisitor,
        LexicalDollarBlockVisitor,
      ] as LexicalExportVisitor<never, never>[],
      [createRootEditorSubscription$]: (editor: LexicalEditor) =>
        registerMarkdownShortcuts(editor, [TYPED_MATH_TRANSFORMER]),
    });
  },
});

type SerializedInlineMathNode = Spread<
  { tex: string; display: boolean },
  SerializedLexicalNode
>;

/** A formula inside a line of text: `$…$`, or `$$…$$` when `display`. */
export class InlineMathNode extends DecoratorNode<React.ReactNode> {
  __tex: string;
  __display: boolean;

  static getType() {
    return "inline-math";
  }

  static clone(node: InlineMathNode) {
    return new InlineMathNode(node.__tex, node.__display, node.__key);
  }

  static importJSON(json: SerializedInlineMathNode) {
    return $createInlineMathNode(json.tex, json.display);
  }

  constructor(tex = "", display = false, key?: NodeKey) {
    super(key);
    this.__tex = tex;
    this.__display = display;
  }

  exportJSON(): SerializedInlineMathNode {
    return {
      ...super.exportJSON(),
      type: "inline-math",
      version: 1,
      tex: this.__tex,
      display: this.__display,
    };
  }

  createDOM(_config: EditorConfig) {
    const span = document.createElement("span");
    span.className = this.__display
      ? "inline-math inline-math--display"
      : "inline-math";
    return span;
  }

  updateDOM(prev: InlineMathNode, dom: HTMLElement) {
    if (prev.__display !== this.__display) {
      dom.classList.toggle("inline-math--display", this.__display);
    }
    return false;
  }

  getTex() {
    return this.getLatest().__tex;
  }

  isDisplay() {
    return this.getLatest().__display;
  }

  setTex(tex: string) {
    this.getWritable().__tex = tex;
  }

  setDisplay(display: boolean) {
    this.getWritable().__display = display;
  }

  /** Copy and search see the Markdown form. */
  getTextContent() {
    const fence = this.__display ? "$$" : "$";
    return `${fence}${this.__tex}${fence}`;
  }

  isInline() {
    return true;
  }

  decorate(editor: LexicalEditor) {
    return (
      <InlineMathView
        editor={editor}
        nodeKey={this.__key}
        tex={this.__tex}
        display={this.__display}
      />
    );
  }
}

export function $createInlineMathNode(tex: string, display = false) {
  return new InlineMathNode(tex, display);
}

export function $isInlineMathNode(
  node: LexicalNode | null | undefined,
): node is InlineMathNode {
  return node instanceof InlineMathNode;
}

/**
 * A formula in a note's text, typeset with KaTeX. Click it (or focus it and
 * press Enter) to edit the LaTeX in a small panel; the formula updates as
 * you type. Enter or Esc closes the panel; a formula left empty is removed.
 * "Own line" switches between `$…$` and a centred `$$…$$`.
 *
 * Test ids: `inline-math-formula-button`, `inline-math-source-input`,
 * `inline-math-display-button`.
 *
 * CSS block: `inline-math` (`src/styles/inline-math.css`).
 */
function InlineMathView({
  editor,
  nodeKey,
  tex,
  display,
}: {
  /** The note's editor, for writing changes to the node. */
  editor: LexicalEditor;
  /** Key of the {@link InlineMathNode} shown. */
  nodeKey: NodeKey;
  /** The LaTeX source. */
  tex: string;
  /** Written `$$…$$`: centred on a line of its own. */
  display: boolean;
}) {
  const [open, setOpen] = React.useState(false);

  const update = (fn: (node: InlineMathNode) => void) =>
    editor.update(() => {
      const node = $getNodeByKey(nodeKey);
      if ($isInlineMathNode(node)) fn(node);
    });

  const toggle = (next: boolean) => {
    if (next && !editor.isEditable()) return;
    setOpen(next);
    if (next) return;
    if (!tex.trim()) update((node) => node.remove());
    else update((node) => node.selectNext(0, 0));
    editor.focus();
  };

  return (
    <Popover open={open} onOpenChange={toggle}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-math__formula"
          title="Click to edit the formula"
          aria-label={`Formula: ${tex}`}
          data-testid="inline-math-formula-button"
        >
          {tex.trim() ? (
            <TexView tex={tex} display={display} as="span" />
          ) : (
            <span className="inline-math__empty">empty formula</span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-2">
        <textarea
          className="inline-math__source"
          value={tex}
          rows={2}
          autoFocus
          spellCheck={false}
          placeholder="\frac{a}{b}"
          aria-label="LaTeX source"
          data-testid="inline-math-source-input"
          onChange={(event) => {
            const next = event.target.value;
            update((node) => node.setTex(next));
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              toggle(false);
            }
          }}
          onFocus={(event) => {
            const end = event.currentTarget.value.length;
            event.currentTarget.setSelectionRange(end, end);
          }}
        />
        <div className="inline-math__bar">
          <button
            type="button"
            className={cn(
              "inline-math__toggle",
              display && "inline-math__toggle--on",
            )}
            aria-pressed={display}
            title="Show the formula centred on a line of its own ($$…$$)"
            data-testid="inline-math-display-button"
            onClick={() => update((node) => node.setDisplay(!display))}
          >
            Own line
          </button>
          <span className="inline-math__hint">Enter to finish</span>
        </div>
      </PopoverContent>
    </Popover>
  );
}

const MdastInlineMathVisitor: MdastImportVisitor<InlineMath> = {
  testNode: "inlineMath",
  visitNode({ mdastNode, lexicalParent }) {
    (lexicalParent as unknown as { append(node: LexicalNode): void }).append(
      $createInlineMathNode(mdastNode.value, mdastNode.data?.display ?? false),
    );
  },
};

const MdastMathVisitor: MdastImportVisitor<MathBlock> = {
  testNode: "math",
  visitNode({ mdastNode, actions }) {
    actions.addAndStepInto(
      $createCodeBlockNode({
        code: mdastNode.value,
        language: "math",
        meta: DOLLAR_BLOCK,
      }),
    );
  },
};

const LexicalInlineMathVisitor: LexicalExportVisitor<InlineMathNode, never> = {
  testLexicalNode: $isInlineMathNode,
  visitLexicalNode({ lexicalNode, mdastParent, actions }) {
    actions.appendToParent(
      mdastParent,
      inlineMathNode(lexicalNode.getTex(), lexicalNode.isDisplay()) as never,
    );
  },
};

/** A block opened from `$$` lines is saved between `$$` lines again. */
const LexicalDollarBlockVisitor: LexicalExportVisitor<LexicalNode, never> = {
  priority: 100,
  testLexicalNode: (node): node is LexicalNode =>
    $isCodeBlockNode(node) &&
    node.getLanguage() === "math" &&
    node.getMeta() === DOLLAR_BLOCK,
  visitLexicalNode({ lexicalNode, mdastParent, actions }) {
    if (!$isCodeBlockNode(lexicalNode)) return;
    actions.appendToParent(mdastParent, {
      type: "math",
      meta: null,
      value: lexicalNode.getCode(),
    } as never);
  },
};

/** Typing the closing `$` of `$x^2$` (or `$$…$$`) makes a formula. */
const TYPED_MATH_TRANSFORMER: TextMatchTransformer = {
  type: "text-match",
  trigger: "$",
  regExp: TYPED_MATH,
  dependencies: [InlineMathNode],
  replace(textNode, match) {
    const display = match[1] !== undefined;
    const node = $createInlineMathNode(match[1] ?? match[2], display);
    textNode.replace(node);
    node.selectNext(0, 0);
  },
};
