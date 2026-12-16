import * as React from "react";
import { createPortal } from "react-dom";

import { cn } from "@/lib/cn";

const FileBarSlotContext = React.createContext<HTMLElement | null>(null);

/** Supplies the file bar's slot element to the editor rendered below it. */
export function FileBarSlotProvider({
  slot,
  children,
}: {
  slot: HTMLElement | null;
  children: React.ReactNode;
}) {
  return (
    <FileBarSlotContext.Provider value={slot}>
      {children}
    </FileBarSlotContext.Provider>
  );
}

/**
 * True when a {@link FileBarSlot} here would portal into the file bar. The
 * file bar already scrolls sideways (ScrollRow), so a bar rendered there
 * should not wrap its controls in a scroller of its own.
 */
export function useInFileBar() {
  return React.useContext(FileBarSlotContext) !== null;
}

/**
 * An editor's own top bar, merged into the app's file bar. Inside a pane the
 * children are portalled into the file bar's slot (so the pane shows one bar
 * instead of two stacked ones); anywhere else they render in place inside a
 * div with the original `className`. React context — tooltips, editor state —
 * flows through the portal unchanged.
 *
 * @param props.fit - Size to the children instead of sharing the bar's free
 *   width. For a few extra controls next to another editor's own bar (two
 *   slots side by side): without it each takes half, and a wide neighbour
 *   overflows onto these.
 */
export function FileBarSlot({
  className,
  children,
  fit = false,
  ...props
}: React.ComponentProps<"div"> & { fit?: boolean }) {
  const slot = React.useContext(FileBarSlotContext);
  if (slot) {
    return createPortal(
      <div
        data-slot="file-bar-slot-content"
        className={cn(
          "flex items-center justify-end gap-1.5",
          fit ? "shrink-0" : "min-w-0 flex-1",
        )}
      >
        {children}
      </div>,
      slot,
    );
  }
  return (
    <div className={cn(className)} {...props}>
      {children}
    </div>
  );
}
