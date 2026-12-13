import "@/styles/hub-motion.css";

import {
  animate,
  AnimatePresence,
  type HTMLMotionProps,
  m,
  type Variants,
} from "motion/react";
import * as React from "react";

import { Unfold } from "@/components/unfold";
import { cn } from "@/lib/cn";
import {
  DURATION,
  EASE_STANDARD,
  enter,
  exit,
  glide,
  quick,
} from "@/lib/motion";

/**
 * Motion kit for the Workspace hub. Every timing comes from `@/lib/motion`
 * (the JS mirror of the `--motion-*` design tokens), so the hub moves in
 * the same language as the rest of the app; `MotionProvider` already turns
 * transforms off under "reduce motion", leaving the fades.
 *
 * - {@link MotionList} / {@link MotionItem}: lists whose rows rise in with
 *   a short stagger, glide when they reorder, and fold away when removed.
 * - {@link Collapse}: a body that unfolds to its height and folds back.
 * - {@link Swap}: crossfades between states of one control (label ⇄
 *   confirm, idle ⇄ busy), morphing its box to the new size.
 * - {@link AnimatedNumber}: counts toward a new value instead of jumping.
 * - {@link Pulse}: a breathing placeholder while a scan runs.
 * - {@link Rise}: one block fading up into place.
 */

/** Rows past this index appear at once: a long list must not crawl in. */
const STAGGER_CAP = 24;
const STAGGER = 0.022;

const ROW: Variants = {
  hidden: { opacity: 0, y: 6 },
  shown: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { ...enter, delay: Math.min(i, STAGGER_CAP) * STAGGER },
  }),
  // Popped out of the flow (`popLayout`): neighbours glide into its place.
  gone: { opacity: 0, x: -8, transition: exit },
};

/**
 * A list whose children ({@link MotionItem}) animate in, reorder and out.
 * Renders a `ul` by default; `as="div"` for non-list content. Its box is
 * the positioning context for rows leaving (`hub-motion-list`).
 */
export function MotionList({
  as = "ul",
  className,
  children,
  testId,
}: {
  as?: "ul" | "div";
  className?: string;
  children: React.ReactNode;
  testId?: string;
}) {
  const inner = (
    <AnimatePresence initial={true} mode="popLayout">
      {children}
    </AnimatePresence>
  );
  const cls = cn("hub-motion-list", className);
  return as === "div" ? (
    <m.div className={cls} data-testid={testId}>
      {inner}
    </m.div>
  ) : (
    <m.ul className={cls} data-testid={testId}>
      {inner}
    </m.ul>
  );
}

type ItemProps = {
  /** Place in the entry stagger. */
  index?: number;
  as?: "li" | "div";
  className?: string;
  children: React.ReactNode;
  testId?: string;
};

const ITEM_MOTION = {
  layout: "position" as const,
  variants: ROW,
  initial: "hidden",
  animate: "shown",
  exit: "gone",
  transition: { layout: glide },
};

/**
 * One row of a {@link MotionList}. `index` sets its place in the entry
 * stagger. Needs a stable `key` from the caller.
 */
export const MotionItem = React.forwardRef<HTMLElement, ItemProps>(
  function MotionItem(
    { index = 0, as = "li", className, children, testId },
    ref,
  ) {
    return as === "div" ? (
      <m.div
        ref={ref as React.Ref<HTMLDivElement>}
        custom={index}
        className={className}
        data-testid={testId}
        {...ITEM_MOTION}
      >
        {children}
      </m.div>
    ) : (
      <m.li
        ref={ref as React.Ref<HTMLLIElement>}
        custom={index}
        className={className}
        data-testid={testId}
        {...ITEM_MOTION}
      >
        {children}
      </m.li>
    );
  },
);

/** A body that unfolds to its natural height while `open`. */
export function Collapse({
  open,
  className,
  children,
}: {
  open: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <AnimatePresence initial={false}>
      {open ? (
        <Unfold
          key="body"
          className={className}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1, transition: enter }}
          exit={{ height: 0, opacity: 0, transition: exit }}
        >
          {children}
        </Unfold>
      ) : null}
    </AnimatePresence>
  );
}

/**
 * Crossfades between states of one control. `id` names the state; each
 * change fades the old content out and the new one in, and the wrapper's
 * box morphs between their sizes.
 */
export function Swap({
  id,
  className,
  children,
}: {
  id: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <m.span
      layout
      transition={{ layout: glide }}
      className={cn("hub-swap", className)}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <m.span
          key={id}
          className="hub-swap__face"
          initial={{ opacity: 0, y: 4, filter: "blur(2px)" }}
          animate={{ opacity: 1, y: 0, filter: "blur(0px)", transition: quick }}
          exit={{ opacity: 0, y: -4, filter: "blur(2px)", transition: exit }}
        >
          {children}
        </m.span>
      </AnimatePresence>
    </m.span>
  );
}

/** Counts toward `value` (integers, locale-formatted) instead of jumping. */
export function AnimatedNumber({
  value,
  format = (n: number) => Math.round(n).toLocaleString(),
}: {
  value: number;
  format?: (n: number) => string;
}) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const shown = React.useRef(0);
  React.useEffect(() => {
    const from = shown.current;
    if (from === value) {
      if (ref.current) ref.current.textContent = format(value);
      return;
    }
    const controls = animate(from, value, {
      duration: DURATION.slow * 1.6,
      ease: EASE_STANDARD,
      onUpdate: (n) => {
        shown.current = n;
        if (ref.current) ref.current.textContent = format(n);
      },
    });
    return () => controls.stop();
    // `format` is display-only; re-running on its identity would restart.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <span ref={ref} className="hub-number">
      {format(shown.current)}
    </span>
  );
}

/**
 * Breathing placeholder bars, while the workspace scan (or anything slow)
 * runs. `rows` bars, staggered so the pulse travels down the list.
 */
export function Pulse({
  rows = 4,
  label = "Loading…",
  testId,
}: {
  rows?: number;
  label?: string;
  testId?: string;
}) {
  return (
    <div
      className="hub-pulse"
      role="status"
      aria-label={label}
      data-testid={testId}
    >
      {Array.from({ length: rows }, (_, i) => (
        <m.span
          key={i}
          className="hub-pulse__bar"
          style={{ width: `${92 - ((i * 17) % 38)}%` }}
          initial={{ opacity: 0.35 }}
          animate={{ opacity: [0.35, 0.85, 0.35] }}
          transition={{
            duration: 1.6,
            ease: "easeInOut",
            repeat: Infinity,
            delay: i * 0.12,
          }}
        />
      ))}
    </div>
  );
}

/** One block fading up into place (section heads, panels, notices). */
export function Rise({
  delay = 0,
  className,
  testId,
  children,
  ...props
}: {
  delay?: number;
  className?: string;
  testId?: string;
  children: React.ReactNode;
} & Omit<HTMLMotionProps<"div">, "children">) {
  return (
    <m.div
      data-testid={testId}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: { ...enter, delay } }}
      exit={{ opacity: 0, y: -4, transition: exit }}
      className={className}
      {...props}
    >
      {children}
    </m.div>
  );
}

/**
 * The selected-row fill of a hub side list (`hub-nav`): one shared-layout
 * element per `layoutId`, so selecting another row glides the fill there
 * instead of blinking. Render it first inside the selected row only.
 */
export function NavPill({ layoutId }: { layoutId: string }) {
  return (
    <m.span
      layoutId={layoutId}
      className="hub-nav__pill"
      transition={glide}
      aria-hidden
    />
  );
}
