import "@mdxeditor/editor/style.css";

import {
  codeBlockPlugin,
  codeMirrorPlugin,
  diffSourcePlugin,
  frontmatterPlugin,
  headingsPlugin,
  imagePlugin,
  linkDialogPlugin,
  linkPlugin,
  listsPlugin,
  markdownShortcutPlugin,
  MDXEditor,
  type MDXEditorMethods,
  quotePlugin,
  tablePlugin,
  thematicBreakPlugin,
  toolbarPlugin,
} from "@mdxeditor/editor";
import * as React from "react";

import { askAiReplacePlugin } from "@/features/editors/ask-ai-replace-plugin";
import { blankLinesPlugin } from "@/features/editors/blank-lines-plugin";
import { CODE_MIRROR_THEME } from "@/features/editors/code-mirror-theme";
import { CODE_BLOCK_DESCRIPTOR } from "@/features/editors/CodeBlockEditor";
import { dualSearchPlugin } from "@/features/editors/dual-search/lexical-source";
import { ImageDialog } from "@/features/editors/ImageDialog";
import { useMarkdownCursor } from "@/features/editors/markdown-cursor";
import { MarkdownSkeleton } from "@/features/editors/MarkdownSkeleton";
import { MarkdownToolbar } from "@/features/editors/MarkdownToolbar";
import { MATH_BLOCK_DESCRIPTOR } from "@/features/editors/MathBlockEditor";
import { mathPlugin } from "@/features/editors/math-plugin";
import { noteLinkPlugin } from "@/features/editors/note-link-plugin";
import { notePlacePlugin } from "@/features/editors/note-place-plugin";
import { isWorkspaceHref, resolveHref } from "@/lib/note-links";
import { openFile } from "@/store/actions";
import { useAppDispatch, useAppStore } from "@/store";
import { uiActions } from "@/store/ui-slice";
import { cn } from "@/lib/cn";

/**
 * Code fence languages by key. Keys sharing a label are one entry in the
 * picker (the first key is written), so ```javascript also reads "JavaScript".
 */
const CODE_LANGUAGES = {
  "": "Plain text",
  bash: "Bash",
  css: "CSS",
  html: "HTML",
  java: "Java",
  js: "JavaScript",
  json: "JSON",
  jsx: "JSX",
  math: "Math (LaTeX)",
  md: "Markdown",
  py: "Python",
  sql: "SQL",
  ts: "TypeScript",
  tsx: "TSX",
  yaml: "YAML",
  sh: "Bash",
  shell: "Bash",
  javascript: "JavaScript",
  markdown: "Markdown",
  python: "Python",
  typescript: "TypeScript",
  yml: "YAML",
};

function readAsDataUrl(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/**
 * The main editor: MDXEditor with the full rich-text toolset plus a source /
 * diff toggle. Images are inlined as data URLs so a note stays one file.
 * Mounted with `key={fileId}` by the host — `markdown` is the initial value.
 */
export function MarkdownEditor({
  markdown,
  isDark,
  autoFocus = false,
  onChange,
  fileId,
}: {
  markdown: string;
  isDark: boolean;
  autoFocus?: boolean;
  onChange: (markdown: string) => void;
  /**
   * The note's file id: its caret goes to the status bar as Ln / Col, and its
   * scroll position and caret are kept for the next time it opens.
   */
  fileId?: string;
}) {
  const [error, setError] = React.useState<string | null>(null);
  const editorRef = React.useRef<MDXEditorMethods>(null);
  const rootRef = React.useRef<HTMLDivElement>(null);
  // The source the caret is mapped onto (see `useMarkdownCursor`).
  const markdownRef = React.useRef(markdown);
  useMarkdownCursor(rootRef, markdownRef, fileId);
  const ready = useEditableReady(rootRef);
  useWorkspaceLinkClicks(rootRef);
  const plugins = React.useMemo(
    () => [
      headingsPlugin(),
      listsPlugin(),
      quotePlugin(),
      thematicBreakPlugin(),
      linkPlugin(),
      linkDialogPlugin(),
      imagePlugin({ imageUploadHandler: readAsDataUrl, ImageDialog }),
      tablePlugin(),
      frontmatterPlugin(),
      codeBlockPlugin({
        defaultCodeBlockLanguage: "",
        // ```math fences render with KaTeX (see MathBlockEditor).
        codeBlockEditorDescriptors: [
          MATH_BLOCK_DESCRIPTOR,
          CODE_BLOCK_DESCRIPTOR,
        ],
      }),
      codeMirrorPlugin({
        codeBlockLanguages: CODE_LANGUAGES,
        codeMirrorExtensions: CODE_MIRROR_THEME,
      }),
      diffSourcePlugin({
        viewMode: "rich-text",
        diffMarkdown: markdown,
        codeMirrorExtensions: CODE_MIRROR_THEME,
      }),
      markdownShortcutPlugin(),
      // `$…$` and `$$…$$` LaTeX, typeset with KaTeX.
      mathPlugin(),
      noteLinkPlugin(),
      // Empty lines the user adds are kept in the file (as `&nbsp;`).
      blankLinesPlugin(),
      // Ask AI's "Replace selection" inserts the answer as Markdown.
      askAiReplacePlugin(),
      // ⌘F dual search finds and replaces in the note's text.
      dualSearchPlugin(),
      // A note opens again where it was left.
      ...(fileId ? [notePlacePlugin({ fileId })] : []),
      toolbarPlugin({
        toolbarClassName: "md-toolbar",
        // Our own controls, portalled into the pane's file bar.
        toolbarContents: () => <MarkdownToolbar />,
      }),
    ],
    // `markdown` only seeds the diff baseline; the editor is keyed per file.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  return (
    <div
      ref={rootRef}
      className="relative flex h-full min-h-0 flex-col"
      // The editable block is only as tall as its text, so a click in the
      // empty space below it would otherwise do nothing. Send it to the end.
      onMouseDown={(e) => {
        const target = e.target as HTMLElement;
        const inBody = target.closest(".mdxeditor-diff-source-wrapper");
        const inEditable = target.closest("[contenteditable=true], .cm-editor");
        if (!inBody || inEditable || e.button !== 0) return;
        e.preventDefault();
        editorRef.current?.focus(undefined, { defaultSelection: "rootEnd" });
      }}
    >
      {error ? (
        <div
          role="alert"
          className="border-app-border bg-app-warn/10 font-description text-app-warn shrink-0 border-b px-4 py-1.5 text-[11px]"
        >
          Part of this file could not be shown as rich text ({error}). Switch to
          source mode to edit it directly.
        </div>
      ) : null}
      <MDXEditor
        ref={editorRef}
        markdown={markdown}
        plugins={plugins}
        onChange={(next, initialNormalize) => {
          markdownRef.current = next;
          if (!initialNormalize) onChange(next);
        }}
        onError={({ error: message }) => setError(message)}
        className={cn("app-mdx min-h-0 flex-1", isDark && "dark-theme")}
        contentEditableClassName="md-content"
        placeholder="Start writing…"
        autoFocus={autoFocus}
        spellCheck
      />
      {/* MDXEditor paints its content a few frames after mounting; keep the
          loading skeleton over it until then. */}
      {ready ? null : <MarkdownSkeleton overlay />}
    </div>
  );
}

/**
 * Links to workspace files (`/notes/plan.md`, see `@/lib/note-links`) open
 * the file instead of navigating: ⌘/Ctrl-click in the text (a plain click
 * places the caret), or the link popover's open button. A link whose file
 * is gone says so in the explorer footer.
 */
function useWorkspaceLinkClicks(
  rootRef: React.RefObject<HTMLDivElement | null>,
) {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  React.useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target instanceof Element ? e.target : null;
      const anchor = target?.closest("a");
      const href = anchor?.getAttribute("href");
      if (!anchor || !isWorkspaceHref(href)) return;
      const inText = rootRef.current?.contains(anchor) ?? false;
      const inPopover = !!anchor.closest(".mdxeditor-popup-container");
      if (!inPopover && !inText) return;
      // In the text a plain click edits; only ⌘/Ctrl-click follows.
      if (inText && !(e.metaKey || e.ctrlKey)) return;
      e.preventDefault();
      // Two notes side by side both listen: one opens the file.
      e.stopImmediatePropagation();
      const node = resolveHref(store.getState().fs.nodes, href!);
      if (node?.type === "file") dispatch(openFile(node.id));
      else {
        dispatch(
          uiActions.explorerNoticeSet(
            `Link target not found: ${decodeURIComponent(href!)}`,
          ),
        );
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [rootRef, dispatch, store]);
}

/** Safety net: never leave the skeleton up if the editable never appears. */
const READY_TIMEOUT_MS = 3000;

/** True once MDXEditor's editable content (`.md-content`) is in the DOM. */
function useEditableReady(rootRef: React.RefObject<HTMLDivElement | null>) {
  const [ready, setReady] = React.useState(false);
  React.useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || ready) return;
    const check = () => {
      if (root.querySelector(".md-content")) setReady(true);
    };
    check();
    const observer = new MutationObserver(check);
    observer.observe(root, { childList: true, subtree: true });
    const timer = setTimeout(() => setReady(true), READY_TIMEOUT_MS);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
    };
  }, [rootRef, ready]);
  return ready;
}
