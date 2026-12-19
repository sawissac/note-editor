import { AnimatePresence, m, useReducedMotion } from "motion/react";
import * as React from "react";

import {
  captureDrop,
  droppedEntries,
  routeImport,
} from "@/features/explorer/import-queue";
import { useAppDispatch } from "@/store";
import { uiActions } from "@/store/ui-slice";

/** Hide the overlay once `dragover` stops this long (pointer left). */
const LINGER_MS = 150;

function carriesFiles(e: DragEvent) {
  return Boolean(e.dataTransfer?.types.includes("Files"));
}

/**
 * Spots that take dropped pictures themselves: a canvas board, a slide, an
 * upload field (ImagePane, ColorPane). They only want images, so they keep
 * a drag of images (the overlay steps aside so their highlight shows); any
 * other file is the overlay's, or it would land there and vanish. Upload
 * fields also take sounds, and an audio clip list
 * (`data-audio-drop-target`) takes only sounds. A field that takes one
 * other type names it in `data-drop-type` (the PDF splitter).
 */
const DROP_TARGETS = "[data-file-drop-target]";
const UPLOAD_FIELDS = '[data-slot="file-upload-dropzone"]';
const AUDIO_TARGETS = "[data-audio-drop-target]";
const TYPE_TARGETS = "[data-drop-type]";

/** Every dragged item is a file whose type passes `test`. */
function every(e: DragEvent, test: (type: string) => boolean) {
  const items = Array.from(e.dataTransfer?.items ?? []);
  return (
    items.length > 0 && items.every((i) => i.kind === "file" && test(i.type))
  );
}
const isImage = (type: string) => type.startsWith("image/");
/** Browsers type audio-only WebM / Ogg / MP4 recordings as video. */
const isAudio = (type: string) =>
  type.startsWith("audio/") || /^video\/(webm|ogg|mp4)$/.test(type);
const isMedia = (type: string) => isImage(type) || isAudio(type);

/**
 * A picture spot is under the pointer and the drag is all pictures, an
 * upload field is and the drag is all pictures or sounds, a clip list is
 * and the drag is all sounds, or a field for one type is and the
 * drag is all of that type.
 */
function forDropTarget(e: DragEvent) {
  const wanted =
    e.target instanceof Element
      ? e.target.closest<HTMLElement>(TYPE_TARGETS)?.dataset.dropType
      : undefined;
  return (
    (within(e, DROP_TARGETS) && every(e, isImage)) ||
    (within(e, UPLOAD_FIELDS) && every(e, isMedia)) ||
    (within(e, AUDIO_TARGETS) && every(e, isAudio)) ||
    (wanted !== undefined && every(e, (type) => type === wanted))
  );
}
/**
 * The explorer takes the drop too (into the folder under the pointer, else
 * the root) but keeps the overlay, so it gets the drag events as usual.
 */
const EXPLORER = '[data-testid="explorer"]';

function within(e: DragEvent, selector: string) {
  return e.target instanceof Element && e.target.closest(selector) !== null;
}

/** A modal dialog is open: a drop there isn't meant for the workspace. */
function modalOpen() {
  return (
    document.querySelector(
      '[data-slot="dialog-overlay"], [data-slot="alert-dialog-overlay"], [aria-modal="true"]',
    ) !== null
  );
}

/**
 * Drop zone for files dragged in from the computer (Finder, Explorer, the
 * desktop). While they are over the app an overlay says where they will go;
 * dropping adds them to the workspace root and opens the first one. Dropped
 * folders keep their tree; a folder or a name already taken opens the
 * import dialog to review first (`routeImport`).
 *
 * Only spots that really take the files keep their own drop: picture spots
 * for a drag of images (`DROP_TARGETS`), and the explorer. Everywhere else the overlay owns the drag: editors such
 * as Monaco, the markdown editor and its tables / code blocks cancel every
 * drag for their own text dragging, which once hid the overlay over them.
 * Taking the drop here also stops a stray drop from opening the file in
 * place of the app, which in the desktop app would leave the window on it.
 *
 * Motion while files hover: the frame fades in, the card springs up, the
 * file outline draws itself and an arrow keeps sliding into it (see
 * `DropGlyph`; the loop stays off under reduced motion).
 *
 * Uses BEM block `file-drop` (`src/styles/file-drop.css`).
 *
 * Test id: `file-drop-overlay` (root, while shown).
 */
export function FileDropOverlay() {
  const dispatch = useAppDispatch();
  const [shown, setShown] = React.useState(false);
  const reduce = useReducedMotion();

  React.useEffect(() => {
    let timer: number | undefined;
    const hide = () => {
      window.clearTimeout(timer);
      setShown(false);
    };

    const importDropped = (e: DragEvent) => {
      const files = Array.from(e.dataTransfer?.files ?? []);
      if (!files.length) return;
      // Folders were walked from the drop's entries (see `captureDrop`).
      void droppedEntries(files)
        .then((entries) => dispatch(routeImport(entries, null)))
        .then((skipped) => {
          dispatch(
            uiActions.explorerNoticeSet(
              skipped.length
                ? `Skipped unsupported: ${skipped.join(", ")}`
                : null,
            ),
          );
        });
    };

    // Capture phase on #root: runs before anything inside the app sees the
    // event, so editors can't swallow it. Dialogs (portals outside #root)
    // never reach here, and an open one turns the overlay off.
    const onDragOver = (e: DragEvent) => {
      if (!carriesFiles(e) || modalOpen() || forDropTarget(e)) {
        hide();
        return;
      }
      e.preventDefault();
      e.dataTransfer!.dropEffect = "copy";
      setShown(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(hide, LINGER_MS);
      // The explorer highlights the folder under the pointer: let it see the
      // drag. Elsewhere nothing inside needs it.
      if (!within(e, EXPLORER)) e.stopPropagation();
    };

    const onDrop = (e: DragEvent) => {
      hide();
      if (!carriesFiles(e) || modalOpen() || forDropTarget(e)) return;
      // Dropped folders can only be read while the event runs: take them
      // now, for whoever handles the drop (here or the explorer).
      captureDrop(e.dataTransfer);
      // The explorer's rows and tree take it (see onExplorerDrop).
      if (within(e, EXPLORER)) return;
      e.preventDefault();
      e.stopPropagation();
      importDropped(e);
    };

    // After the explorer had its turn: a drop on its chrome (header,
    // search) that no row or tree took still goes to the root.
    const onExplorerDrop = (e: DragEvent) => {
      if (!carriesFiles(e) || e.defaultPrevented || !within(e, EXPLORER)) {
        return;
      }
      e.preventDefault();
      importDropped(e);
    };

    const root: HTMLElement | Window =
      document.getElementById("root") ?? window;
    root.addEventListener("dragover", onDragOver as EventListener, true);
    root.addEventListener("drop", onDrop as EventListener, true);
    root.addEventListener("drop", onExplorerDrop as EventListener);
    return () => {
      window.clearTimeout(timer);
      root.removeEventListener("dragover", onDragOver as EventListener, true);
      root.removeEventListener("drop", onDrop as EventListener, true);
      root.removeEventListener("drop", onExplorerDrop as EventListener);
    };
  }, [dispatch]);

  return (
    <AnimatePresence>
      {shown ? (
        <m.div
          key="file-drop"
          aria-hidden
          data-testid="file-drop-overlay"
          className="file-drop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.12 }}
        >
          <m.div
            className="file-drop__card"
            initial={{ scale: 0.96, y: 6 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.98 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
          >
            <span className="file-drop__badge">
              <DropGlyph still={Boolean(reduce)} />
            </span>
            <p className="file-drop__title">Drop to add to your workspace</p>
            <p className="file-drop__hint">
              Or drop on a folder in the explorer to add it there.
            </p>
          </m.div>
        </m.div>
      ) : null}
    </AnimatePresence>
  );
}

/** Tabler's `file-import` outline, split into parts so each can move. */
const FILE_BODY = "M5 13v-8a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2h-5.5";
const FILE_FOLD = "M14 3v4a1 1 0 0 0 1 1h4";
const ARROW_SHAFT = "M2 19h7";
const ARROW_HEAD = "M6 16l3 3l-3 3";

const DRAW = { duration: 0.5, ease: "easeOut" } as const;

/**
 * The drop card's icon, animated in SVG: the page outline draws itself,
 * its folded corner follows, then an arrow slides into the page on a loop.
 * `still` (reduced motion) shows the finished icon without movement.
 */
function DropGlyph({ still }: { still: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className="file-drop__icon"
    >
      <m.path
        d={FILE_BODY}
        initial={still ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={DRAW}
      />
      <m.path
        d={FILE_FOLD}
        initial={still ? false : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ ...DRAW, duration: 0.3, delay: 0.35 }}
      />
      <m.g
        initial={still ? false : { x: -6, opacity: 0 }}
        animate={
          still ? undefined : { x: [-6, 0, 0, 2], opacity: [0, 1, 1, 0] }
        }
        transition={{
          duration: 1.6,
          times: [0, 0.35, 0.75, 1],
          ease: "easeInOut",
          repeat: Infinity,
          delay: 0.55,
        }}
      >
        <path d={ARROW_SHAFT} />
        <path d={ARROW_HEAD} />
      </m.g>
    </svg>
  );
}
