import { m } from "motion/react";

import { cn } from "@/lib/cn";
import { EASE_STANDARD, pop } from "@/lib/motion";

/**
 * Success check: a ring draws itself round, the tick strokes in after it,
 * and the whole mark gives one small pop. Draws in `currentColor`.
 *
 * @param props.draw - Play the drawing on mount (default). `false` paints
 *   the finished mark at once — for a state the user did not just cause
 *   (a tab that was already saved).
 * @param props.className - Mixed onto the `<svg>` (size and colour).
 *
 * CSS: BEM block `success-check` (`src/styles/craft.css`).
 */
export function SuccessCheck({
  draw = true,
  className,
}: {
  draw?: boolean;
  className?: string;
}) {
  return (
    <m.svg
      viewBox="0 0 24 24"
      aria-hidden
      className={cn("success-check", className)}
      initial={draw ? { scale: 0.8 } : false}
      animate={{ scale: 1, transition: { ...pop, delay: 0.32 } }}
    >
      <m.circle
        className="success-check__ring"
        cx="12"
        cy="12"
        r="9.25"
        // Start the stroke at twelve o'clock, drawing clockwise.
        transform="rotate(-90 12 12)"
        initial={draw ? { pathLength: 0, opacity: 0.4 } : false}
        animate={{
          pathLength: 1,
          opacity: 1,
          transition: { duration: 0.32, ease: EASE_STANDARD },
        }}
      />
      <m.path
        className="success-check__tick"
        d="M7.75 12.4 10.6 15.2 16.4 9.2"
        initial={draw ? { pathLength: 0 } : false}
        animate={{
          pathLength: 1,
          transition: { duration: 0.24, ease: EASE_STANDARD, delay: 0.22 },
        }}
      />
    </m.svg>
  );
}
