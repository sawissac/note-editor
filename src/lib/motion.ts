import type { Transition } from "motion/react";

/**
 * Motion presets for `motion/react`, mirroring the CSS motion tokens in
 * `src/styles/compacto/tokens.css` (`--motion-duration-*`, `--motion-ease-*`)
 * so JS-driven and CSS-driven animations share one timing language.
 *
 * Enter = standard ease; exit = accelerate ease and ~30% shorter.
 */
export const EASE_STANDARD = [0.2, 0, 0, 1] as const;
export const EASE_ACCELERATE = [0.4, 0, 1, 1] as const;

export const DURATION = {
  instant: 0.08,
  fast: 0.15,
  base: 0.22,
  slow: 0.32,
} as const;

/** Things appearing: rows, tabs, panes. */
export const enter: Transition = {
  duration: DURATION.base,
  ease: EASE_STANDARD,
};

/** Things leaving: shorter and accelerating, so removal never feels laggy. */
export const exit: Transition = {
  duration: DURATION.fast,
  ease: EASE_ACCELERATE,
};

/** Small state swaps (labels, icons). */
export const quick: Transition = {
  duration: DURATION.fast,
  ease: EASE_STANDARD,
};

/** Shared-element moves (sliding indicators, reflowing lists). */
export const glide: Transition = {
  type: "spring",
  stiffness: 520,
  damping: 42,
  mass: 0.8,
};

/**
 * Side panels opening: the explorer drawer sliding in, the docked
 * explorer's content fading up. Matches `--motion-duration-slow` /
 * `--motion-ease-standard`, which ease the docked panels' widths in
 * `src/styles/app-shell.css`, so content and edge travel together.
 */
export const slideIn: Transition = {
  duration: DURATION.slow,
  ease: EASE_STANDARD,
};

/**
 * Side panels leaving: long enough to read as a slide rather than a blink,
 * accelerating away so it never lingers.
 */
export const slideOut: Transition = {
  duration: DURATION.base,
  ease: EASE_ACCELERATE,
};

/** Expo-out: fast start, long soft landing — for big, whole-screen moves. */
export const EASE_SMOOTH = [0.16, 1, 0.3, 1] as const;

/**
 * Whole-screen mode switches (workbench ⇄ Home): long enough to read as a
 * camera move, eased so it never feels like it lingers. Transform + opacity
 * only, so it stays on the compositor.
 */
export const zoom: Transition = {
  duration: 0.48,
  ease: EASE_SMOOTH,
};

/**
 * Small affirmations popping into place — digits, icons, a like: a quick,
 * lightly bouncy spring. Pair it with {@link quick} for `opacity` / `filter`
 * (`{ ...pop, opacity: quick, filter: quick }`) so blur never overshoots.
 */
export const pop: Transition = {
  type: "spring",
  stiffness: 640,
  damping: 30,
  mass: 0.7,
};

/**
 * Toasts arriving: a soft spring up out of a blur. Opacity and blur take
 * the plain enter ease so they never overshoot.
 */
export const toastIn: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 32,
  mass: 0.9,
  opacity: enter,
  filter: enter,
};

/** Toasts leaving: accelerating, a little longer than {@link exit}. */
export const toastOut: Transition = {
  duration: DURATION.base,
  ease: EASE_ACCELERATE,
};
