import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { cn } from "@/lib/cn";
import { EASE_SMOOTH, exit, pop, quick } from "@/lib/motion";

/** Sparks around the ring, evenly spaced, alternating near and far. */
const SPARKS = Array.from({ length: 8 }, (_, i) => {
  const angle = (i / 8) * Math.PI * 2 - Math.PI / 2;
  const reach = i % 2 ? 13 : 17;
  return { x: Math.cos(angle) * reach, y: Math.sin(angle) * reach };
});

/**
 * Like button face: the glyph of a like / favourite toggle. Liking pops
 * the filled glyph in on a springy overshoot, flashes a ring outward and
 * throws a little burst of sparks; un-liking just swaps back quietly. All
 * in `currentColor`, so the button's colour is the like's colour. Put it
 * inside the toggle button you already have (which owns `aria-pressed`).
 *
 * The burst plays only on a change made while mounted — a list of already
 * liked items paints still.
 *
 * @param props.liked - Current state.
 * @param props.on - Glyph while liked (filled).
 * @param props.off - Glyph while not liked (outline).
 * @param props.className - Mixed onto the root.
 *
 * CSS: BEM block `like-icon` (`src/styles/craft.css`).
 */
export function LikeIcon({
  liked,
  on,
  off,
  className,
}: {
  liked: boolean;
  on: React.ReactNode;
  off: React.ReactNode;
  className?: string;
}) {
  // Counts likes made here; each one keys a fresh burst.
  const [burst, setBurst] = React.useState(0);
  const was = React.useRef(liked);
  React.useEffect(() => {
    if (liked && !was.current) setBurst((n) => n + 1);
    was.current = liked;
  }, [liked]);

  return (
    <span className={cn("like-icon", className)}>
      <AnimatePresence initial={false} mode="popLayout">
        <m.span
          key={liked ? "on" : "off"}
          className="like-icon__glyph"
          initial={liked ? { scale: 0.2, rotate: -30 } : { opacity: 0 }}
          animate={{
            scale: 1,
            rotate: 0,
            opacity: 1,
            transition: liked
              ? { type: "spring", stiffness: 520, damping: 12, mass: 0.7 }
              : quick,
          }}
          exit={{ opacity: 0, scale: 0.6, transition: exit }}
        >
          {liked ? on : off}
        </m.span>
      </AnimatePresence>
      {burst ? (
        <React.Fragment key={burst}>
          <m.span
            aria-hidden
            className="like-icon__ring"
            initial={{ scale: 0.3, opacity: 0.7 }}
            animate={{
              scale: 1.25,
              opacity: 0,
              transition: { duration: 0.45, ease: EASE_SMOOTH },
            }}
          />
          {SPARKS.map((spark, i) => (
            <m.span
              key={i}
              aria-hidden
              className="like-icon__spark"
              initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
              animate={{
                x: spark.x,
                y: spark.y,
                scale: 0,
                opacity: 0,
                transition: {
                  ...pop,
                  scale: { duration: 0.5, ease: EASE_SMOOTH },
                  opacity: { duration: 0.5, ease: EASE_SMOOTH },
                },
              }}
            />
          ))}
        </React.Fragment>
      ) : null}
    </span>
  );
}
