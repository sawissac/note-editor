import { m, type Transition } from "motion/react";
import * as React from "react";

import { cn } from "@/lib/cn";

type Pose = { x: string; y: number; rotate: number; scale: number };

/** At rest: a tidy pile, each sheet peeking out a little higher. */
const STACKED: Pose[] = [
  { x: "0%", y: 0, rotate: 0, scale: 1 },
  { x: "0%", y: -7, rotate: -3, scale: 0.94 },
  { x: "0%", y: -13, rotate: 3.5, scale: 0.88 },
];

/** Fanned, by how many sheets there are: front sheet lifts, the rest
 *  swing out to either side like cards in a hand. */
const FANNED: Record<number, Pose[]> = {
  1: [{ x: "0%", y: -5, rotate: 0, scale: 1.04 }],
  2: [
    { x: "20%", y: -3, rotate: 5, scale: 1 },
    { x: "-20%", y: -3, rotate: -5, scale: 0.96 },
  ],
  3: [
    { x: "0%", y: -7, rotate: 0, scale: 1.03 },
    { x: "-42%", y: 1, rotate: -9, scale: 0.93 },
    { x: "42%", y: 1, rotate: 9, scale: 0.93 },
  ],
};

const SPRING: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 26,
  mass: 0.8,
};

/**
 * Card stack: up to three cards piled in the middle of their box. While
 * `fanned`, the pile opens out — the front card lifts, the others swing to
 * either side on a spring — and it settles back when let go. Children past
 * the third are not drawn.
 *
 * The caller decides when it fans (usually: its card is hovered or holds
 * focus), so the whole tile can be the hover target.
 *
 * @param props.children - The cards, front first.
 * @param props.fanned - Open the pile.
 * @param props.className - Mixed onto the root.
 *
 * CSS: BEM block `card-stack` (`src/styles/craft.css`).
 */
export function CardStack({
  children,
  fanned,
  className,
}: {
  children: React.ReactNode;
  fanned: boolean;
  className?: string;
}) {
  const cards = React.Children.toArray(children).slice(0, 3);
  const fan = FANNED[cards.length] ?? FANNED[3];
  return (
    <span className={cn("card-stack", className)}>
      {cards.map((card, i) => (
        <m.span
          key={React.isValidElement(card) && card.key != null ? card.key : i}
          className="card-stack__card"
          style={{ zIndex: cards.length - i }}
          initial={false}
          animate={fanned ? fan[i] : STACKED[i]}
          transition={{ ...SPRING, delay: fanned ? i * 0.025 : 0 }}
        >
          {card}
        </m.span>
      ))}
    </span>
  );
}
