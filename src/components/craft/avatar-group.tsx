import { m, type Variants } from "motion/react";
import type * as React from "react";

import { cn } from "@/lib/cn";
import { glide, quick } from "@/lib/motion";

/** Overlap between neighbours at rest, and the gap once fanned, in px.
 *  Fanning changes real margins — not transforms — so the list grows in
 *  layout: what follows it moves aside instead of being covered, and each
 *  coin's hit area stays under its picture (no hover flicker). */
const OVERLAP = -10;
const GAP = 4;

const ITEM: Variants = {
  rest: (i: number) => ({
    marginLeft: i ? OVERLAP : 0,
    y: 0,
    scale: 1,
    zIndex: 0,
    transition: glide,
  }),
  spread: (i: number) => ({
    marginLeft: i ? GAP : 0,
    y: 0,
    scale: 1,
    zIndex: 0,
    transition: glide,
  }),
  lift: (i: number) => ({
    marginLeft: i ? GAP : 0,
    y: -4,
    scale: 1.12,
    zIndex: 2,
    transition: glide,
  }),
};

const TIP: Variants = {
  rest: { opacity: 0, y: 4, transition: quick },
  spread: { opacity: 0, y: 4, transition: quick },
  lift: { opacity: 1, y: 0, transition: quick },
};

export type AvatarGroupItem = {
  /** Stable key. */
  id: string;
  /** Name, shown on hover and read by screen readers. */
  label: string;
  /** What sits in the circle (an icon, initials, an image). */
  content: React.ReactNode;
};

/**
 * Avatar group: overlapping circles that fan apart while the pointer is
 * over the group; the one under the pointer lifts, comes to the front and
 * shows its name. Past `max`, a "+N" coin stands for the rest.
 *
 * @param props.items - The avatars, front to back in reading order.
 * @param props.max - Most avatars drawn before the "+N" coin. Default 5.
 * @param props.label - Accessible name of the list.
 * @param props.onSelect - Makes each avatar a button; fires with its id.
 * @param props.className - Mixed onto the `<ul>`.
 * @param props["data-testid"] - Lands on the `<ul>`; the buttons of a group
 *   with `onSelect` derive `${id}-${item.id}-button` from it.
 *
 * CSS: BEM block `avatar-group` (`src/styles/craft.css`).
 */
export function AvatarGroup({
  items,
  max = 5,
  label,
  onSelect,
  className,
  "data-testid": testId,
}: {
  items: AvatarGroupItem[];
  max?: number;
  label: string;
  onSelect?: (id: string) => void;
  className?: string;
  "data-testid"?: string;
}) {
  const shown = items.slice(0, max);
  const rest = items.length - shown.length;
  return (
    <m.ul
      className={cn("avatar-group", className)}
      aria-label={label}
      data-testid={testId}
      initial="rest"
      animate="rest"
      whileHover="spread"
    >
      {shown.map((item, i) => (
        <m.li
          key={item.id}
          className="avatar-group__item"
          custom={i}
          variants={ITEM}
          whileHover="lift"
        >
          {onSelect ? (
            <button
              type="button"
              className="avatar-group__avatar avatar-group__avatar--button"
              aria-label={item.label}
              data-testid={testId ? `${testId}-${item.id}-button` : undefined}
              onClick={() => onSelect(item.id)}
            >
              {item.content}
            </button>
          ) : (
            <>
              <span className="avatar-group__avatar" aria-hidden>
                {item.content}
              </span>
              <span className="avatar-group__name">{item.label}</span>
            </>
          )}
          <m.span aria-hidden className="avatar-group__tip" variants={TIP}>
            {item.label}
          </m.span>
        </m.li>
      ))}
      {rest > 0 ? (
        <m.li
          className="avatar-group__item"
          custom={shown.length}
          variants={ITEM}
        >
          <span
            className="avatar-group__avatar avatar-group__avatar--more"
            aria-hidden
          >
            +{rest}
          </span>
          <span className="avatar-group__name">and {rest} more</span>
        </m.li>
      ) : null}
    </m.ul>
  );
}
