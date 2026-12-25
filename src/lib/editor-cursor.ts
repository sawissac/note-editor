import { createPerFileStore } from "@/lib/per-file-store";

/**
 * Where the caret sits in a file's text editor, for the status bar's
 * "Ln 1, Col 2 (10 selected)". `line` / `column` are 1-based, of the file's
 * source text (Markdown's rich text maps its caret back onto the source);
 * `selected` counts characters.
 */
export type EditorCursor = {
  line?: number;
  column?: number;
  selected: number;
};

const store = createPerFileStore<EditorCursor>({ selected: 0 });

/** Report `fileId`'s cursor (merged into the last report); null forgets it. */
export const publishCursor = store.publish;

/** `fileId`'s cursor, live; undefined until its editor reports one. */
export const useEditorCursor = store.useValue;
