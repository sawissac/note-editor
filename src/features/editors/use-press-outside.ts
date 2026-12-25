import * as React from "react";

/**
 * Closes a popover that lives on a React Flow board when anything outside it
 * is pressed.
 *
 * Radix waits for the click before it closes a popover, and stays open when
 * something stops the mouse events on the way. React Flow stops them on the
 * board and its nodes (they start a pan or a drag), so a press there never
 * closed it. This listens for the press itself, before the board sees it.
 *
 * Spread `trigger` on the `PopoverTrigger` and `content` on the
 * `PopoverContent`.
 */
export function usePressOutside(
  open: boolean,
  onOpen: (open: boolean) => void,
) {
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const contentRef = React.useRef<HTMLDivElement>(null);
  // Closed by a press elsewhere: the focus belongs to what was pressed.
  const pressedRef = React.useRef(false);
  const close = React.useEffectEvent(() => onOpen(false));

  React.useEffect(() => {
    if (!open) return;
    pressedRef.current = false;
    const onPress = (e: PointerEvent) => {
      const target = e.target as Node;
      // The trigger closes it by itself, on the click.
      if (triggerRef.current?.contains(target)) return;
      if (contentRef.current?.contains(target)) return;
      pressedRef.current = true;
      close();
    };
    document.addEventListener("pointerdown", onPress, true);
    return () => document.removeEventListener("pointerdown", onPress, true);
  }, [open]);

  return {
    trigger: { ref: triggerRef },
    content: {
      ref: contentRef,
      onCloseAutoFocus: (e: Event) => {
        if (pressedRef.current) e.preventDefault();
      },
    },
  };
}
