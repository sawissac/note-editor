import { createPerFileStore } from "@/lib/per-file-store";

/** One count the open file's editor shows in the status bar: "5 Notes". */
export type EditorCount = {
  /** Stable key, also the status bar item's test id suffix. */
  id: string;
  n: number;
  /** Noun after 1 ("Note"). */
  one: string;
  /** Noun after any other number ("Notes"). */
  many: string;
  /** Tooltip. */
  title?: string;
};

type Counts = { items: readonly EditorCount[] };

const store = createPerFileStore<Counts>({ items: [] });

/**
 * Report what `fileId`'s editor is made of (a `.prompter` board's notes
 * and chains, say) for the status bar; null forgets it. Publish a new
 * array only when a number changes.
 */
export const publishCounts = (
  fileId: string,
  items: readonly EditorCount[] | null,
) => store.publish(fileId, items ? { items } : null);

/** `fileId`'s counts, live; undefined until its editor reports some. */
export const useEditorCounts = store.useValue;
