import * as React from "react";

import { cn } from "@/lib/cn";

/** Letters animated at most; the rest of a long value is past the edge. */
const MAX_CHARS = 120;
const CHAR_MS = 460;
const STAGGER_MS = 12;

/** Cheap stable noise in [-1, 1] — the same letter drifts the same way. */
function noise(i: number, salt: number) {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return (x - Math.floor(x)) * 2 - 1;
}

export type DissolveFrame = {
  /** Text to break up. */
  text: string;
  /** Where the field's text box sits inside the overlay's positioned parent. */
  box: { left: number; top: number; width: number; height: number };
  /** How far the field had scrolled its text sideways. */
  scrollLeft: number;
  /** The field's type, so the letters match the glyphs they replace. */
  font: React.CSSProperties;
};

/**
 * Measures a text field for {@link DissolveText}: where its text box sits
 * inside the field's offset parent, its scroll, and its type. Returns null
 * for an empty field or when the user asked for reduced motion.
 */
export function measureDissolve(
  input: HTMLInputElement | null,
): DissolveFrame | null {
  if (!input?.value) return null;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return null;
  }
  const cs = getComputedStyle(input);
  const px = (v: string) => Number.parseFloat(v) || 0;
  const left = input.offsetLeft + px(cs.borderLeftWidth) + px(cs.paddingLeft);
  const right = px(cs.borderRightWidth) + px(cs.paddingRight);
  return {
    text: input.value,
    box: {
      left,
      top: input.offsetTop,
      width: Math.max(0, input.offsetWidth - (left - input.offsetLeft) - right),
      height: input.offsetHeight,
    },
    scrollLeft: input.scrollLeft,
    font: {
      fontFamily: cs.fontFamily,
      fontSize: cs.fontSize,
      fontWeight: cs.fontWeight,
      letterSpacing: cs.letterSpacing,
      color: cs.color,
    },
  };
}

/**
 * Input clear with dissolve: the text a field just lost, laid over the
 * field exactly where it was, breaking up letter by letter from left to
 * right — each letter drifts off on its own path, shrinks and blurs away —
 * while the empty field is already live underneath. Calls `onDone` when
 * the last letter is gone.
 *
 * Purely visual (`aria-hidden`, no pointer events). Pair with
 * {@link measureDissolve}, taken just before the value is cleared.
 *
 * @param props.frame - The measured field.
 * @param props.onDone - Remove the overlay.
 * @param props.className - Mixed onto the overlay.
 *
 * CSS: BEM block `dissolve-text` (`src/styles/craft.css`).
 */
export function DissolveText({
  frame,
  onDone,
  className,
}: {
  frame: DissolveFrame;
  onDone: () => void;
  className?: string;
}) {
  const chars = Array.from(frame.text).slice(0, MAX_CHARS);
  const done = React.useRef(onDone);
  done.current = onDone;
  React.useEffect(() => {
    const timer = setTimeout(
      () => done.current(),
      CHAR_MS + chars.length * STAGGER_MS + 40,
    );
    return () => clearTimeout(timer);
  }, [chars.length]);

  return (
    <span
      aria-hidden
      className={cn("dissolve-text", className)}
      style={{ ...frame.box, ...frame.font }}
    >
      <span
        className="dissolve-text__line"
        style={{ transform: `translateX(${-frame.scrollLeft}px)` }}
      >
        {chars.map((char, i) => (
          <span
            // Letters repeat; their place in the line is the identity.
            key={i}
            className="dissolve-text__char"
            style={
              {
                "--dissolve-i": i,
                "--dissolve-x": `${noise(i, 1) * 10}px`,
                "--dissolve-y": `${-6 - Math.abs(noise(i, 2)) * 10}px`,
                "--dissolve-r": `${noise(i, 3) * 40}deg`,
              } as React.CSSProperties
            }
          >
            {char}
          </span>
        ))}
      </span>
    </span>
  );
}
