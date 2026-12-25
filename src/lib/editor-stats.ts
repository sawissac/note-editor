import { createPerFileStore } from "@/lib/per-file-store";

/**
 * Size of a file's text, for the status bar: its line count and its
 * "{..}: 300" character count.
 */
export type EditorStats = {
  lines: number;
  chars: number;
};

const store = createPerFileStore<EditorStats>({ lines: 1, chars: 0 });

/** Report `fileId`'s size; null forgets it. */
export const publishStats = store.publish;

/** `fileId`'s size, live; undefined until its editor reports one. */
export const useEditorStats = store.useValue;

/** Line count and length of `text`, as an editor numbers its lines. */
export function statsOf(text: string): EditorStats {
  let lines = 1;
  for (let i = 0; i < text.length; i++) if (text.charCodeAt(i) === 10) lines++;
  return { lines, chars: text.length };
}
