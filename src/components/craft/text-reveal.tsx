import { m, type Variants } from "motion/react";

import { cn } from "@/lib/cn";
import { EASE_SMOOTH } from "@/lib/motion";

const LINE: Variants = {
  hidden: {},
  shown: (stagger: number) => ({ transition: { staggerChildren: stagger } }),
};

const WORD: Variants = {
  hidden: { opacity: 0, y: "0.4em", filter: "blur(8px)" },
  shown: {
    opacity: 1,
    y: "0em",
    filter: "blur(0px)",
    transition: { duration: 0.6, ease: EASE_SMOOTH },
  },
};

/**
 * Text reveal: a line arrives word by word, each one rising out of a blur,
 * the first time it scrolls into view. The words stay real text separated
 * by real spaces, so wrapping, selection and screen readers are untouched.
 *
 * Render it inside the heading element (`<h2><TextReveal text="…" /></h2>`).
 *
 * @param props.text - The line to reveal.
 * @param props.stagger - Seconds between words. Default 0.05.
 * @param props.className - Mixed onto the wrapping span.
 *
 * CSS: BEM block `text-reveal` (`src/styles/craft.css`).
 */
export function TextReveal({
  text,
  stagger = 0.05,
  className,
}: {
  text: string;
  stagger?: number;
  className?: string;
}) {
  const parts = text.split(/(\s+)/);
  return (
    <m.span
      className={cn("text-reveal", className)}
      variants={LINE}
      custom={stagger}
      initial="hidden"
      whileInView="shown"
      viewport={{ once: true, amount: 0.6 }}
    >
      {parts.map((part, i) =>
        /^\s+$/.test(part) || !part ? (
          part
        ) : (
          <m.span
            // Words repeat; their place in the line is the identity.
            key={`${i}-${part}`}
            className="text-reveal__word"
            variants={WORD}
          >
            {part}
          </m.span>
        ),
      )}
    </m.span>
  );
}
