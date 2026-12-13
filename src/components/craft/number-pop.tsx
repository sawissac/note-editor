import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { cn } from "@/lib/cn";
import { exit, pop, quick } from "@/lib/motion";

const defaultFormat = (n: number) => n.toLocaleString();

/**
 * A number whose changed digits pop in. Only the digits that differ move:
 * going up, the new digit rises from below while the old one leaves
 * upward; going down, the other way round. Neighbours glide when the
 * number gains or loses a digit. The first paint is static.
 *
 * Screen readers get the plain formatted value once; the moving digits are
 * `aria-hidden`.
 *
 * @param props.value - The number shown.
 * @param props.format - Turns the number into text (default: locale
 *   grouping). Digits are matched by their place from the right, so
 *   prefixes and suffixes ("99+", "120%") work too.
 * @param props.className - Mixed onto the root (a BEM element of the
 *   caller's block, for font and colour).
 *
 * CSS: BEM block `number-pop` (`src/styles/craft.css`).
 *
 * @example
 * ```tsx
 * <NumberPop value={trashCount} format={(n) => (n > 99 ? "99+" : `${n}`)} />
 * ```
 */
export function NumberPop({
  value,
  format = defaultFormat,
  className,
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
}) {
  const text = format(value);
  const previous = React.useRef(value);
  // Read during render: the direction belongs to this change only.
  const direction = value >= previous.current ? 1 : -1;
  React.useEffect(() => {
    previous.current = value;
  }, [value]);

  const chars = Array.from(text);
  return (
    <span className={cn("number-pop", className)}>
      <span className="number-pop__label">{text}</span>
      <span aria-hidden className="number-pop__digits">
        <AnimatePresence initial={false} mode="popLayout" custom={direction}>
          {chars.map((char, i) => {
            // Place from the right: "9" → "10" keeps the ones column.
            const place = chars.length - i;
            return (
              <m.span
                key={`${place}:${char}`}
                className="number-pop__digit"
                layout="position"
                custom={direction}
                variants={DIGIT}
                initial="enter"
                animate="shown"
                exit="leave"
              >
                {char}
              </m.span>
            );
          })}
        </AnimatePresence>
      </span>
    </span>
  );
}

const DIGIT = {
  enter: (dir: number) => ({
    opacity: 0,
    y: `${dir * 0.55}em`,
    scale: 0.5,
    filter: "blur(2px)",
  }),
  shown: {
    opacity: 1,
    y: "0em",
    scale: 1,
    filter: "blur(0px)",
    transition: { ...pop, opacity: quick, filter: quick },
  },
  leave: (dir: number) => ({
    opacity: 0,
    y: `${dir * -0.55}em`,
    scale: 0.5,
    filter: "blur(2px)",
    transition: exit,
  }),
};
