import "@/styles/math-block.css";
import {
  type CodeBlockEditorDescriptor,
  type CodeBlockEditorProps,
  useCodeBlockEditorContext,
} from "@mdxeditor/editor";
import { IconCheck, IconMathFunction, IconTrash } from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { TexView } from "@/components/tex-view";
import { exit, glide } from "@/lib/motion";

/**
 * A ```math fenced block in the Markdown editor, typeset with KaTeX. Click
 * the formula (or focus it and press Enter) to edit the LaTeX below a live
 * preview; Done, Escape or clicking away returns to the formula. The fence
 * is saved as-is, so GitHub, GitLab and Obsidian render it too.
 *
 * Test ids: `math-block`, `math-block-preview-button`, `math-block-source-input`,
 * `math-block-done-button`, `math-block-delete-button`.
 *
 * CSS block: `math-block` (`src/styles/math-block.css`).
 */
function MathBlockEditor({ code, focusEmitter }: CodeBlockEditorProps) {
  const { setCode, lexicalNode, parentEditor } = useCodeBlockEditorContext();
  const [source, setSource] = React.useState(code);
  const [editing, setEditing] = React.useState(!code.trim());
  const rootRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    focusEmitter.subscribe(() => setEditing(true));
  }, [focusEmitter]);

  React.useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${input.scrollHeight}px`;
  }, [source, editing]);

  return (
    <div
      ref={rootRef}
      className={editing ? "math-block math-block--editing" : "math-block"}
      data-testid="math-block"
      // Keys belong to the textarea, not to the surrounding rich-text editor.
      onKeyDown={(event) => event.nativeEvent.stopImmediatePropagation()}
      onBlur={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget as Node | null)) {
          setEditing(false);
        }
      }}
    >
      <button
        type="button"
        className="math-block__preview"
        title={editing ? undefined : "Click to edit the formula"}
        data-testid="math-block-preview-button"
        onClick={() => setEditing(true)}
      >
        {source.trim() ? (
          <TexView tex={source} display />
        ) : (
          <span className="math-block__placeholder">
            <IconMathFunction className="math-block__icon" />
            Empty formula — click to write LaTeX
          </span>
        )}
      </button>
      <AnimatePresence initial={false}>
        {editing && (
          <m.div
            key="source"
            className="math-block__editor"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0, transition: exit }}
            transition={glide}
          >
            <textarea
              ref={inputRef}
              className="math-block__source"
              value={source}
              rows={2}
              autoFocus
              spellCheck={false}
              placeholder="\frac{a}{b} = c"
              aria-label="LaTeX source"
              data-testid="math-block-source-input"
              onChange={(event) => {
                setSource(event.target.value);
                setCode(event.target.value);
              }}
              onKeyDown={(event) => {
                if (event.key === "Escape") setEditing(false);
              }}
              // Open with the caret at the end, ready to keep typing.
              onFocus={(event) => {
                const end = event.currentTarget.value.length;
                event.currentTarget.setSelectionRange(end, end);
              }}
            />
            <div className="math-block__bar">
              <span className="math-block__label">LaTeX · KaTeX</span>
              <button
                type="button"
                className="math-block__action math-block__action--danger"
                title="Delete this formula"
                data-testid="math-block-delete-button"
                onClick={() => parentEditor.update(() => lexicalNode.remove())}
              >
                <IconTrash className="math-block__icon" />
              </button>
              <button
                type="button"
                className="math-block__action"
                data-testid="math-block-done-button"
                onClick={() => setEditing(false)}
              >
                <IconCheck className="math-block__icon" />
                Done
              </button>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Registers {@link MathBlockEditor} for ```math fences (ahead of CodeMirror). */
export const MATH_BLOCK_DESCRIPTOR: CodeBlockEditorDescriptor = {
  priority: 10,
  match: (language) => language === "math" || language === "latex-math",
  Editor: MathBlockEditor,
};
