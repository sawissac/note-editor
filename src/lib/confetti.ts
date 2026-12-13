/**
 * Confetti burst — a short, celebratory spray from an element (a finished
 * timer's toast), in the active palette's own colours. `canvas-confetti`
 * and `colord` load on first use, so neither ships in the entry chunk.
 *
 * Does nothing under "reduce motion". The canvas it draws on is
 * full-window, click-through, and removed when the last piece lands.
 */

/** Palette tokens the pieces are cut from: one hue family plus its ink. */
const TOKENS = [
  "--app-accent",
  "--app-accent-dim",
  "--app-success",
  "--app-border-accent",
  "--app-bright",
];

export async function burstConfetti(
  from?: Element | null,
  { pieces = 70 }: { pieces?: number } = {},
) {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const [{ default: confetti }, { colord }] = await Promise.all([
    import("canvas-confetti"),
    import("colord"),
  ]);

  const css = getComputedStyle(document.documentElement);
  const colors = TOKENS.map((token) => css.getPropertyValue(token).trim())
    .map((value) => colord(value))
    .filter((c) => c.isValid())
    // Faint tokens (rgba borders) become their full-strength hue.
    .map((c) => c.alpha(1).toHex());

  const rect = from?.getBoundingClientRect();
  const origin = rect
    ? {
        x: (rect.left + rect.width / 2) / window.innerWidth,
        y: (rect.top + rect.height / 2) / window.innerHeight,
      }
    : { x: 0.5, y: 0.6 };

  const base = {
    origin,
    colors: colors.length ? colors : undefined,
    disableForReducedMotion: true,
    // Above toasts (z-150) and menus (z-200).
    zIndex: 400,
    scalar: 0.85,
    ticks: 160,
  };
  // Two puffs: a tight upward pop, then a wider, slower spray.
  void confetti({
    ...base,
    particleCount: Math.round(pieces * 0.55),
    spread: 55,
    startVelocity: 34,
    angle: 75,
  });
  void confetti({
    ...base,
    particleCount: Math.round(pieces * 0.45),
    spread: 100,
    startVelocity: 22,
    angle: 60,
    decay: 0.92,
  });
}
