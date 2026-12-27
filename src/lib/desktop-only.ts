import * as React from "react";

import { useMediaQuery } from "@/lib/use-media-query";

/** Narrowest window the editors fit in: Tailwind's `lg` breakpoint. */
export const DESKTOP_MIN_WIDTH = 1024;

/** The primary pointer is a finger, or can't hover: phones and tablets. */
const TOUCH_QUERY = "(pointer: coarse), (pointer: none), (hover: none)";

/**
 * Bento is desktop-only. A device is NOT a desktop when its primary pointer
 * is a finger or can't hover (phones, tablets — iPadOS too, despite its Mac
 * user agent), or when the viewport is narrower than
 * {@link DESKTOP_MIN_WIDTH} (tablet-sized windows, DevTools responsive mode).
 */
export const NOT_DESKTOP_QUERY = `${TOUCH_QUERY}, (max-width: ${DESKTOP_MIN_WIDTH - 0.02}px)`;

/** One-off check for boot code. */
export function isDesktopDevice(): boolean {
  return !window.matchMedia(NOT_DESKTOP_QUERY).matches;
}

/** Live check; re-renders when the window is resized or the device emulation changes. */
export function useIsDesktop(): boolean {
  return !useMediaQuery(NOT_DESKTOP_QUERY);
}

/** Live check: the device is used by touch, so no window size would do. */
export function useIsTouchDevice(): boolean {
  return useMediaQuery(TOUCH_QUERY);
}

function subscribeToResize(onChange: () => void) {
  window.addEventListener("resize", onChange);
  return () => window.removeEventListener("resize", onChange);
}

/** The window's width in CSS pixels, as media queries measure it. */
export function useWindowWidth(): number {
  return React.useSyncExternalStore(subscribeToResize, () => window.innerWidth);
}
