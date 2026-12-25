import * as React from "react";

const LOWER = "abcdefghijklmnopqrstuvwxyz";
const UPPER = LOWER.toUpperCase();
const DIGITS = "0123456789";

/** Pieces animated at most; the rest are simply there. */
const MAX_PIECES = 80;
/** Longer pieces (paragraphs) are not rolled letter by letter. */
const MAX_LETTERS = 80;
/** Each piece starts a little after the one before it, up to a limit. */
const STAGGER_MS = 40;
const MAX_DELAY_MS = 480;
/** How long one piece rolls: a base, plus a little per letter. */
const ROLL_MS = 320;
const LETTER_MS = 14;
const MAX_ROLL_MS = 640;
/** Time between two random letters in the same place. */
const TICK_MS = 45;

const SETTLING = "build-result__piece--settling";

/** A random letter of the same sort, so widths and line breaks hold still. */
function rolled(char: string) {
  const set = /[0-9]/.test(char)
    ? DIGITS
    : /[a-z]/.test(char)
      ? LOWER
      : /[A-Z]/.test(char)
        ? UPPER
        : null;
  return set ? set[Math.floor(Math.random() * set.length)] : char;
}

/**
 * Plays a fresh result in: every generated piece (`[data-piece]` inside
 * `box`) rolls through random letters and settles from left to right, one
 * piece after another. The text is written straight to the elements, so
 * React does not re-render per frame; stopping early leaves the final text.
 * Nothing moves under "reduce motion".
 *
 * @param box - Element holding the pieces.
 * @param serial - Build to play; null shows the text as it is.
 */
export function useSettle(
  box: React.RefObject<HTMLElement | null>,
  serial: number | null,
) {
  React.useLayoutEffect(() => {
    const root = box.current;
    if (serial === null || !root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const items = [...root.querySelectorAll<HTMLElement>("[data-piece]")]
      .slice(0, MAX_PIECES)
      .map((el, i) => {
        const text = el.textContent ?? "";
        const letters = [...text];
        return {
          el,
          text,
          letters,
          from: Math.min(i * STAGGER_MS, MAX_DELAY_MS),
          roll: Math.min(ROLL_MS + letters.length * LETTER_MS, MAX_ROLL_MS),
          done: false,
        };
      })
      .filter((item) => item.letters.length <= MAX_LETTERS);
    if (!items.length) return;

    const settle = (item: (typeof items)[number]) => {
      if (item.done) return;
      item.done = true;
      item.el.textContent = item.text;
      item.el.classList.remove(SETTLING);
    };
    for (const { el } of items) el.classList.add(SETTLING);

    const start = performance.now();
    let frame = 0;
    let lastTick = -Infinity;
    const paint = (now: number) => {
      const tick = now - lastTick >= TICK_MS;
      if (tick) lastTick = now;
      let busy = false;
      for (const item of items) {
        if (item.done) continue;
        const progress = (now - start - item.from) / item.roll;
        if (progress >= 1) {
          settle(item);
          continue;
        }
        busy = true;
        if (!tick) continue;
        const fixed = Math.floor(Math.max(0, progress) * item.letters.length);
        item.el.textContent = item.letters
          .map((char, i) => (i < fixed ? char : rolled(char)))
          .join("");
      }
      if (busy) frame = requestAnimationFrame(paint);
    };
    paint(start);
    return () => {
      cancelAnimationFrame(frame);
      items.forEach(settle);
    };
  }, [box, serial]);
}
