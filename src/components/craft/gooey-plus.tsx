import { IconPlus } from "@tabler/icons-react";
import { m, type Transition } from "motion/react";
import * as React from "react";

import { cn } from "@/lib/cn";
import { exit, quick } from "@/lib/motion";

/** Centre-to-centre distance between bubbles, in px (44px bubbles). */
const STEP = 56;
/** Room the blur needs around the blobs so their edges are not cut off. */
const BLEED = 16;
const BUBBLE = 44;

const BUBBLE_SPRING: Transition = {
  type: "spring",
  stiffness: 520,
  damping: 30,
  mass: 0.9,
};

export type GooeyPlusAction = {
  /** Stable key; also names the option's test id. */
  id: string;
  label: string;
  icon: React.ReactNode;
  onSelect: () => void;
};

/**
 * Gooey plus reveal: a round "+" that, pressed, turns into "×" while its
 * actions squeeze out of it upward like drops of liquid — the bubbles stay
 * joined by a stretching bridge until they pull apart — each with its name
 * beside it. Pressing again, Escape, picking an action or clicking
 * elsewhere pulls them back in.
 *
 * The liquid is one SVG-filtered layer of plain circles (blur + alpha
 * threshold); the real buttons sit above it unfiltered, so icons, labels
 * and focus rings stay sharp. Closed actions are `inert`.
 *
 * @param props.label - Accessible name of the "+" (and of the action group).
 * @param props.actions - The options, nearest the "+" first.
 * @param props.className - Mixed onto the root (place it from the parent).
 * @param props["data-testid"] - Base id: the "+" gets `${id}-trigger`, each
 *   action `${id}-${action.id}-button`.
 *
 * CSS: BEM block `gooey-plus` (`src/styles/craft.css`).
 */
export function GooeyPlus({
  label,
  actions,
  className,
  "data-testid": testId,
}: {
  label: string;
  actions: GooeyPlusAction[];
  className?: string;
  "data-testid"?: string;
}) {
  const [open, setOpen] = React.useState(false);
  const rootRef = React.useRef<HTMLDivElement>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const reactId = React.useId();
  // `url(#…)` wants a plain identifier.
  const filterId = `gooey-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const groupId = `${filterId}-actions`;

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      setOpen(false);
      triggerRef.current?.focus();
    };
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onDown, true);
    };
  }, [open]);

  const lift = (i: number) => (open ? -(i + 1) * STEP : 0);
  // Out: nearest first. Back in: farthest first, so they queue home.
  const delay = (i: number) =>
    open ? i * 0.04 : (actions.length - 1 - i) * 0.03;

  return (
    <div ref={rootRef} className={cn("gooey-plus", className)}>
      <svg className="gooey-plus__defs" aria-hidden focusable="false">
        <defs>
          <filter
            id={filterId}
            x="-50%"
            y="-50%"
            width="200%"
            height="200%"
            colorInterpolationFilters="sRGB"
          >
            <feGaussianBlur in="SourceGraphic" stdDeviation="7" result="blur" />
            <feColorMatrix
              in="blur"
              mode="matrix"
              values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"
              result="goo"
            />
            <feComposite in="SourceGraphic" in2="goo" operator="atop" />
          </filter>
        </defs>
      </svg>

      <div
        aria-hidden
        className="gooey-plus__blobs"
        style={{
          height: BUBBLE + actions.length * STEP + BLEED * 2,
          filter: `url(#${filterId})`,
        }}
      >
        <m.span
          className="gooey-plus__blob"
          animate={{ scale: open ? 0.92 : 1 }}
          transition={BUBBLE_SPRING}
        />
        {actions.map((action, i) => (
          <m.span
            key={action.id}
            className="gooey-plus__blob"
            initial={false}
            animate={{ y: lift(i), scale: open ? 1 : 0.6 }}
            transition={{ ...BUBBLE_SPRING, delay: delay(i) }}
          />
        ))}
      </div>

      <div
        id={groupId}
        role="group"
        aria-label={label}
        inert={!open}
        className="gooey-plus__actions"
      >
        {actions.map((action, i) => (
          <m.button
            key={action.id}
            type="button"
            className="gooey-plus__option"
            aria-label={action.label}
            data-testid={testId ? `${testId}-${action.id}-button` : undefined}
            initial={false}
            animate={{
              y: lift(i),
              opacity: open ? 1 : 0,
              transition: {
                y: { ...BUBBLE_SPRING, delay: delay(i) },
                opacity: open ? { ...quick, delay: delay(i) + 0.08 } : exit,
              },
            }}
            onClick={() => {
              setOpen(false);
              action.onSelect();
            }}
          >
            <span aria-hidden className="gooey-plus__option-icon">
              {action.icon}
            </span>
            <m.span
              aria-hidden
              className="gooey-plus__label"
              initial={false}
              animate={{
                opacity: open ? 1 : 0,
                x: open ? 0 : 8,
                transition: open ? { ...quick, delay: delay(i) + 0.12 } : exit,
              }}
            >
              {action.label}
            </m.span>
          </m.button>
        ))}
      </div>

      <button
        ref={triggerRef}
        type="button"
        className="gooey-plus__trigger"
        aria-label={label}
        aria-expanded={open}
        aria-controls={groupId}
        data-testid={testId ? `${testId}-trigger` : undefined}
        onClick={() => setOpen((v) => !v)}
      >
        <m.span
          aria-hidden
          className="gooey-plus__trigger-glyph"
          animate={{ rotate: open ? 135 : 0 }}
          transition={BUBBLE_SPRING}
        >
          <IconPlus className="gooey-plus__trigger-icon" />
        </m.span>
      </button>
    </div>
  );
}
