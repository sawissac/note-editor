/**
 * Keeps Markdown links to files working when those files move: after a
 * rename or a move (of the file, or of a folder above it) every note that
 * linked to the old path is re-written to the new one. Open editors reload
 * the notes that changed.
 */
import { saveOpenEditors } from "@/features/editors/pane-context";
import { kindOf } from "@/lib/file-types";
import { hrefOf, rewriteLinks } from "@/lib/note-links";
import { storage } from "@/lib/storage";
import { type AppStore, actionListener, type RootState } from "@/store";
import { fsActions } from "@/store/fs-slice";
import { getDescendantIds, getPath } from "@/store/selectors";
import { uiActions } from "@/store/ui-slice";

/** Quiet time to gather a multi-row move into one pass. */
const SETTLE_MS = 120;

export function installNoteLinkSync(store: AppStore) {
  /** Old decoded path → new href, gathered until the next pass. */
  const moves = new Map<string, string>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const pass = async () => {
    if (!moves.size) return;
    const batch = new Map(moves);
    moves.clear();
    const nodes = store.getState().fs.nodes;
    const notes = Object.values(nodes).filter(
      (n) => n.type === "file" && kindOf(n.name) === "markdown",
    );
    const changed: string[] = [];
    // Editors flush first, so the rewrite starts from what is on screen.
    await saveOpenEditors(notes.map((n) => n.id));
    for (const note of notes) {
      const text = await storage.getContent(note.id).catch(() => null);
      if (typeof text !== "string" || !text.includes("](/")) continue;
      const next = rewriteLinks(text, batch);
      if (next === null) continue;
      await storage.setContent(note.id, next);
      changed.push(note.id);
    }
    if (changed.length) {
      for (const id of changed) store.dispatch(fsActions.nodeTouched(id));
      store.dispatch(uiActions.contentReplaced(changed));
    }
  };

  actionListener.startListening({
    predicate: (action) =>
      fsActions.nodeRenamed.match(action) || fsActions.nodeMoved.match(action),
    effect: (action, api) => {
      const before = (api.getOriginalState() as RootState).fs.nodes;
      const after = (api.getState() as RootState).fs.nodes;
      const id = (action.payload as { id: string }).id;
      if (!before[id] || !after[id]) return;
      for (const moved of getDescendantIds(after, id)) {
        if (!before[moved]) continue;
        const from = getPath(before, moved).join("/");
        if (from !== getPath(after, moved).join("/")) {
          moves.set(from, hrefOf(after, moved));
        }
      }
      clearTimeout(timer);
      timer = setTimeout(() => void pass(), SETTLE_MS);
    },
  });
}
