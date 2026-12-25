import { IconArrowBackUp, IconX } from "@tabler/icons-react";
import { m } from "motion/react";
import * as React from "react";

import { cn } from "@/lib/cn";
import { toastIn, toastOut } from "@/lib/motion";

/** How long it stays up; stands still while hovered or focused. */
const TOAST_MS = 7000;

export type UndoNotice = {
  /** New for every notice, so a second one plays its own arrival. */
  id: string;
  /** What happened: "iPhone 17 removed". */
  text: string;
  /** Puts it back. */
  undo: () => void;
};

/**
 * Renders the "… removed · Undo" toast at the foot of the `.responsive`
 * editor. Shown after a screen or a site is removed; the only way back, so
 * its clock stops while the pointer or focus is on it.
 *
 * @remarks
 * Status: stable — Type: composite
 *
 * State & behavior: springs up out of a blur, leaves blurring down; a
 * hairline along its foot shows the time left. Calls `onClose` when the time
 * is up, after Undo, or on its close button.
 *
 * Composition: render inside `AnimatePresence`, keyed by `notice.id`.
 *
 * Accessibility: `role="status"`.
 *
 * Test ids: `responsive-toast`, `responsive-toast-undo-button`,
 * `responsive-toast-close-button`.
 *
 * CSS classes: `responsive-toast`, `responsive-toast--paused`
 * (`src/styles/responsive-pane.css`).
 *
 * @example
 * ```tsx
 * <AnimatePresence>
 *   {notice ? <UndoToast key={notice.id} notice={notice} onClose={clear} /> : null}
 * </AnimatePresence>
 * ```
 */
export function UndoToast({
  notice,
  onClose,
}: {
  /** What to say and how to undo it. */
  notice: UndoNotice;
  /** Fires once when the toast should go, whatever the reason. */
  onClose: () => void;
}) {
  const [paused, setPaused] = React.useState(false);
  const left = React.useRef(TOAST_MS);
  const close = React.useRef(onClose);
  close.current = onClose;

  React.useEffect(() => {
    if (paused) return;
    const started = Date.now();
    const timer = setTimeout(() => close.current(), left.current);
    return () => {
      clearTimeout(timer);
      left.current = Math.max(0, left.current - (Date.now() - started));
    };
  }, [paused]);

  return (
    <m.div
      role="status"
      className={cn("responsive-toast", paused && "responsive-toast--paused")}
      data-testid="responsive-toast"
      style={{ x: "-50%" }}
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
      <span className="responsive-toast__text">{notice.text}</span>
      <button
        type="button"
        className="responsive-toast__undo"
        data-testid="responsive-toast-undo-button"
        onClick={() => {
          notice.undo();
          onClose();
        }}
      >
        <IconArrowBackUp aria-hidden className="responsive-toast__icon" />
        Undo
      </button>
      <button
        type="button"
        className="responsive-toast__close"
        aria-label="Dismiss"
        data-testid="responsive-toast-close-button"
        onClick={onClose}
      >
        <IconX aria-hidden className="responsive-toast__icon" />
      </button>
      <span
        aria-hidden
        className="responsive-toast__time"
        style={{ animationDuration: `${TOAST_MS}ms` }}
      />
    </m.div>
  );
}
