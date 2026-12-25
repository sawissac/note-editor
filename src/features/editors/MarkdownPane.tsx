import * as React from "react";

import { MarkdownSkeleton } from "@/features/editors/MarkdownSkeleton";
import { NoteBacklinks } from "@/features/editors/NoteBacklinks";
import {
  type PaneProps,
  useSaveHandler,
} from "@/features/editors/pane-context";
import { useDebouncedSave } from "@/features/editors/use-file-content";
import { publishStats, statsOf } from "@/lib/editor-stats";
import { saveContent } from "@/store/actions";
import { useAppDispatch } from "@/store";

// MDXEditor is the heaviest editor — keep it out of the entry chunk so the
// app shell paints first (LCP); it loads under the pane's Suspense.
const MarkdownEditor = React.lazy(() =>
  import("@/features/editors/MarkdownEditor").then((m) => ({
    default: m.MarkdownEditor,
  })),
);

/**
 * `.md` files: the rich MDXEditor, autosaved as the user types, with the
 * notes that link here underneath.
 *
 * CSS: BEM block `markdown-pane` (`src/styles/note-links.css`).
 */
export function MarkdownPane({
  id,
  content,
  isDark,
  autoFocus,
  registerSave,
}: PaneProps) {
  const dispatch = useAppDispatch();
  const latest = React.useRef(typeof content === "string" ? content : "");
  // Read once at mount — MDXEditor only honours autoFocus on its first render.
  const [focusOnMount] = React.useState(autoFocus);
  const save = useDebouncedSave(
    (value) => void dispatch(saveContent(id, value)),
  );
  useSaveHandler(registerSave, () => dispatch(saveContent(id, latest.current)));
  // Status bar: the note's size (lines, characters of its Markdown
  // source). Its caret (Ln / Col) is reported by MarkdownEditor.
  React.useEffect(() => {
    publishStats(id, statsOf(latest.current));
    return () => publishStats(id, null);
  }, [id]);

  return (
    <div className="markdown-pane">
      <div className="markdown-pane__editor">
        {/* Own boundary: an editor-shaped skeleton while MDXEditor (~400 kB)
            loads, instead of flashing the note's raw Markdown source. */}
        <React.Suspense fallback={<MarkdownSkeleton />}>
          <MarkdownEditor
            markdown={latest.current}
            fileId={id}
            isDark={isDark}
            autoFocus={focusOnMount}
            onChange={(value) => {
              latest.current = value;
              publishStats(id, statsOf(value));
              save(value);
            }}
          />
        </React.Suspense>
      </div>
      <NoteBacklinks id={id} />
    </div>
  );
}
