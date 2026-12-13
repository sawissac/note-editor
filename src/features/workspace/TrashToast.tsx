import { IconArrowBackUp, IconTrash, IconX } from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { toastIn, toastOut } from "@/lib/motion";
import { restoreTrashEntry } from "@/store/actions";
import { useAppDispatch, useAppSelector } from "@/store";
import { uiActions } from "@/store/ui-slice";

/** How long the toast stays up (paused while hovered or focused). */
const TOAST_MS = 8000;

/**
 * "Moved “plan.md” to Trash · Undo" — shown after every delete, bottom
 * right. Undo puts the rows back where they were; "Trash" opens the list
 * of everything deleted in the last 30 days.
 *
 * Motion: springs up out of a blur and leaves blurring down; a hairline
 * along its foot shows the time left and stops while the toast is hovered
 * or focused (the dismiss timer pauses with it, then resumes where it was).
 *
 * Test ids: `trash-toast`, `trash-toast-undo-button`,
 * `trash-toast-open-button`, `trash-toast-close-button`.
 *
 * CSS: BEM block `trash-toast` (`src/styles/trash.css`).
 */
export function TrashToast() {
  const dispatch = useAppDispatch();
  const toast = useAppSelector((s) => s.ui.trashToast);
  const [paused, setPaused] = React.useState(false);
  // Time this toast still has; pausing keeps the rest instead of restarting.
  const left = React.useRef(TOAST_MS);
  React.useEffect(() => {
    left.current = TOAST_MS;
  }, [toast?.entryId]);

  React.useEffect(() => {
    if (!toast || paused) return;
    const started = Date.now();
    const timer = setTimeout(
      () => dispatch(uiActions.trashToastSet(null)),
      left.current,
    );
    return () => {
      clearTimeout(timer);
      left.current = Math.max(0, left.current - (Date.now() - started));
    };
  }, [toast, paused, dispatch]);

  return (
    <AnimatePresence>
      {toast ? (
        <m.div
          key={toast.entryId}
          role="status"
          className={cn("trash-toast", paused && "trash-toast--paused")}
          data-testid="trash-toast"
          initial={{ opacity: 0, y: 24, scale: 0.9, filter: "blur(8px)" }}
          animate={{
            opacity: 1,
            y: 0,
            scale: 1,
            filter: "blur(0px)",
            transition: toastIn,
          }}
          exit={{
            opacity: 0,
            y: 12,
            scale: 0.96,
            filter: "blur(6px)",
            transition: toastOut,
          }}
          onPointerEnter={() => setPaused(true)}
          onPointerLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <IconTrash aria-hidden className="trash-toast__icon" />
          <span className="trash-toast__message">{toast.message}</span>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="trash-toast__action"
            data-testid="trash-toast-undo-button"
            onClick={() => dispatch(restoreTrashEntry(toast.entryId))}
          >
            <IconArrowBackUp aria-hidden />
            Undo
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="xs"
            className="trash-toast__action"
            data-testid="trash-toast-open-button"
            onClick={() => {
              dispatch(uiActions.trashToastSet(null));
              dispatch(uiActions.trashOpenSet(true));
            }}
          >
            Trash
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className="trash-toast__close"
            aria-label="Dismiss"
            data-testid="trash-toast-close-button"
            onClick={() => dispatch(uiActions.trashToastSet(null))}
          >
            <IconX aria-hidden />
          </Button>
          <span
            aria-hidden
            className="trash-toast__timer"
            style={{ animationDuration: `${TOAST_MS}ms` }}
          />
        </m.div>
      ) : null}
    </AnimatePresence>
  );
}
