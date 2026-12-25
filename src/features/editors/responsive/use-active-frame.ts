import * as React from "react";

/** How often the focused frame is looked at while the user is inside one. */
const LOOK_MS = 250;

/**
 * Tells which framed website the user has clicked into.
 *
 * A page inside an `<iframe>` keeps its clicks to itself. What the app does
 * get is its own window losing focus while `document.activeElement` turns
 * into that frame. Going from one frame straight to another sends nothing at
 * all, so while a frame has focus it is looked at every {@link LOOK_MS}.
 *
 * Also sends a `focusin` from the frame, which the browser does not: open
 * popovers close on it, and the split editor learns which half is in use.
 *
 * @param rootRef - only frames inside this element count
 * @param onFrame - fires once each time focus enters a frame
 */
export function useActiveFrame(
  rootRef: React.RefObject<HTMLElement | null>,
  onFrame: (frame: HTMLIFrameElement) => void,
) {
  const callback = React.useRef(onFrame);
  callback.current = onFrame;

  React.useEffect(() => {
    let current: Element | null = null;
    let timer: ReturnType<typeof setInterval> | undefined;

    const look = () => {
      const active = document.activeElement;
      if (active === current) return;
      current = active;
      if (!(active instanceof HTMLIFrameElement)) return;
      if (!rootRef.current?.contains(active)) return;
      active.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
      callback.current(active);
    };
    const stop = () => {
      clearInterval(timer);
      timer = undefined;
      current = null;
    };
    const start = () => {
      stop();
      if (!(document.activeElement instanceof HTMLIFrameElement)) return;
      look();
      timer = setInterval(look, LOOK_MS);
    };

    window.addEventListener("blur", start);
    window.addEventListener("focus", stop);
    return () => {
      window.removeEventListener("blur", start);
      window.removeEventListener("focus", stop);
      stop();
    };
  }, [rootRef]);
}
