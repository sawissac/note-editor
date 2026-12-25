import * as React from "react";

import { type PrompterDoc, serializePrompter } from "@/lib/prompter-doc";

/** Undo steps kept. */
const HISTORY_LIMIT = 100;
/** Changes of one sort this close together undo as one step. */
const QUIET_MS = 500;

/** A board as it was: the document and its saved text (for comparing). */
type Snapshot = { doc: PrompterDoc; text: string };
type ChangeKind = "structure" | "move" | "edit";

/** What sort of change led from `a` to `b`. */
function changeKind(a: PrompterDoc, b: PrompterDoc): ChangeKind {
  const sameIds = (
    x: readonly { id: string }[],
    y: readonly { id: string }[],
  ) => x.length === y.length && x.every((item, i) => item.id === y[i].id);
  if (!sameIds(a.notes, b.notes) || !sameIds(a.links, b.links)) {
    return "structure";
  }
  return a.notes.some((n, i) => n.x !== b.notes[i].x || n.y !== b.notes[i].y)
    ? "move"
    : "edit";
}

/**
 * Undo and redo for a `.prompter` board. It watches the document instead of
 * the actions, so every edit counts, whoever made it: typing, a drag, a
 * link, React Flow's own Delete, a dictation.
 *
 * Changes of one sort in a quick row (a burst of typing, one drag) make one
 * step; a change of another sort starts a new one, so deleting a note just
 * after typing in it never takes the typing along.
 *
 * @param props.doc - The board now.
 * @param props.text - `doc` serialized.
 * @param props.dragging - Notes are being dragged: the step stays open.
 * @param props.latest - Reads the newest board, ahead of `doc` when that
 *   one is deferred.
 * @param props.onRestore - Puts a board back.
 */
export function useBoardHistory({
  doc,
  text,
  dragging,
  latest,
  onRestore,
}: {
  doc: PrompterDoc;
  text: string;
  dragging: boolean;
  latest: () => PrompterDoc;
  onRestore: (doc: PrompterDoc) => void;
}) {
  const [, redraw] = React.useReducer((n: number) => n + 1, 0);
  const history = React.useRef<{
    past: Snapshot[];
    future: Snapshot[];
    /** The board at the last finished step. */
    base: Snapshot;
    /** The board as last seen; differs from `base` while a step is open. */
    seen: Snapshot;
    kind: ChangeKind | null;
  } | null>(null);
  history.current ??= {
    past: [],
    future: [],
    base: { doc, text },
    seen: { doc, text },
    kind: null,
  };
  const h = history.current;

  /** Closes the open step, if there is one. */
  const commit = React.useCallback(() => {
    h.kind = null;
    if (h.seen.text === h.base.text) return;
    h.past.push(h.base);
    if (h.past.length > HISTORY_LIMIT) h.past.shift();
    h.base = h.seen;
    redraw();
  }, [h]);

  const see = React.useCallback(
    (next: Snapshot) => {
      if (next.text === h.seen.text) return;
      const kind = changeKind(h.seen.doc, next.doc);
      if (h.kind && h.kind !== kind) commit();
      h.kind = kind;
      h.seen = next;
      if (h.future.length) {
        h.future = [];
        redraw();
      }
    },
    [h, commit],
  );

  React.useEffect(() => {
    see({ doc, text });
    if (dragging) return;
    const timer = setTimeout(commit, QUIET_MS);
    return () => clearTimeout(timer);
  }, [doc, text, dragging, see, commit]);

  const step = React.useCallback(
    (from: "past" | "future", to: "past" | "future") => {
      const now = latest();
      see({ doc: now, text: serializePrompter(now) });
      commit();
      const target = h[from].pop();
      if (!target) return;
      h[to].push(h.base);
      h.base = target;
      h.seen = target;
      redraw();
      onRestore(target.doc);
    },
    [h, see, commit, latest, onRestore],
  );

  return {
    canUndo: h.past.length > 0 || text !== h.base.text,
    canRedo: h.future.length > 0,
    undo: React.useCallback(() => step("past", "future"), [step]),
    redo: React.useCallback(() => step("future", "past"), [step]),
  };
}
