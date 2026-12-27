import "@mdxeditor/editor/style.css";

import {
  codeBlockPlugin,
  codeMirrorPlugin,
  headingsPlugin,
  linkPlugin,
  listsPlugin,
  MDXEditor,
  type MDXEditorMethods,
  quotePlugin,
  tablePlugin,
  thematicBreakPlugin,
} from "@mdxeditor/editor";
import * as React from "react";

import { CODE_MIRROR_THEME } from "@/features/editors/code-mirror-theme";
import { CODE_BLOCK_DESCRIPTOR } from "@/features/editors/CodeBlockEditor";
import { MATH_BLOCK_DESCRIPTOR } from "@/features/editors/MathBlockEditor";
import { mathPlugin } from "@/features/editors/math-plugin";
import { cn } from "@/lib/cn";

/**
 * The least time between two updates, ms. Each one reads the whole prompt
 * again and rebuilds it on screen, too much for every letter of a long one.
 */
const UPDATE_GAP_MS = 150;

/**
 * The joined prompt of a `.prompter` chain, shown in the same MDXEditor the
 * notes app uses, read-only: the text comes from the chained notes, so it
 * is edited there. Follows `markdown` without remounting (no flash between
 * keystrokes on the board): at once, then at most every
 * {@link UPDATE_GAP_MS} while it keeps changing.
 *
 * Loaded lazily by `PrompterPane`, so MDXEditor is its own chunk.
 *
 * @param props.markdown - The prompt to show.
 * @param props.isDark - App theme, for MDXEditor's dark styles.
 *
 * CSS: shares the notes editor's `app-mdx` / `md-content` styling
 * (`src/index.css`); the frame is `prompter-preview` in
 * `src/styles/prompter-pane.css`.
 */
export default function PrompterPreview({
  markdown,
  isDark,
}: {
  markdown: string;
  isDark: boolean;
}) {
  const editorRef = React.useRef<MDXEditorMethods>(null);
  // What the editor shows now, so an unchanged prompt is never re-set.
  const shown = React.useRef(markdown);
  const shownAt = React.useRef(-Infinity);
  const plugins = React.useMemo(
    () => [
      headingsPlugin(),
      listsPlugin(),
      quotePlugin(),
      thematicBreakPlugin(),
      linkPlugin(),
      tablePlugin(),
      codeBlockPlugin({
        defaultCodeBlockLanguage: "",
        codeBlockEditorDescriptors: [
          MATH_BLOCK_DESCRIPTOR,
          CODE_BLOCK_DESCRIPTOR,
        ],
      }),
      codeMirrorPlugin({
        codeBlockLanguages: { "": "Plain text" },
        codeMirrorExtensions: CODE_MIRROR_THEME,
      }),
      mathPlugin(),
    ],
    [],
  );

  React.useEffect(() => {
    if (shown.current === markdown) return;
    const show = () => {
      shown.current = markdown;
      shownAt.current = performance.now();
      editorRef.current?.setMarkdown(markdown);
    };
    const wait = shownAt.current + UPDATE_GAP_MS - performance.now();
    if (wait <= 0) {
      show();
      return;
    }
    const timer = setTimeout(show, wait);
    return () => clearTimeout(timer);
  }, [markdown]);

  return (
    <MDXEditor
      ref={editorRef}
      markdown={markdown}
      plugins={plugins}
      readOnly
      className={cn("app-mdx prompter-preview__editor", isDark && "dark-theme")}
      contentEditableClassName="md-content"
      placeholder="The joined prompt appears here."
    />
  );
}
