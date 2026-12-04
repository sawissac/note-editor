import type { Icon } from "@tabler/icons-react";
import { m } from "motion/react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { enter } from "@/lib/motion";

/** Staggered entrance: art, then title, text, actions and tips in turn. */
const rise = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: enter },
};
const stagger = {
  hidden: {},
  show: { transition: { staggerChildren: 0.07, delayChildren: 0.04 } },
};

export type EmptyTip = {
  icon?: Icon;
  /** A key to show as a `<kbd>` before the label. */
  keys?: string;
  label: ReactNode;
};

/**
 * The shared "nothing here yet" screen: a looping illustration (one of the
 * `*Art` components from `@/components/empty-art`), a title that says what
 * the space is for, a line on how to fill it, optional actions, and short
 * tips. Rows rise in one after another; the art loops gently and holds
 * still under "reduce motion".
 *
 * @param art - Illustration, usually an `*Art` component.
 * @param title - What this space is for, in a few words.
 * @param children - How to fill it: one or two plain sentences.
 * @param body - Wide content under the text, e.g. a drop zone.
 * @param actions - Buttons or chips that fill it for you.
 * @param tips - Small hints shown last (gestures, shortcuts).
 * @param paper - On an always-white stage (canvas, graph): fixed light colours.
 * @param compact - Smaller, for a panel or a column rather than a whole pane.
 * @param testId - `data-testid` on the root.
 *
 * CSS block: `empty-state` (`src/styles/empty-state.css`).
 */
export function EmptyState({
  art,
  title,
  children,
  body,
  actions,
  tips,
  paper = false,
  compact = false,
  testId,
}: {
  art?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
  body?: ReactNode;
  actions?: ReactNode;
  tips?: EmptyTip[];
  paper?: boolean;
  compact?: boolean;
  testId?: string;
}) {
  return (
    <m.div
      className={cn(
        "empty-state",
        paper && "empty-state--paper",
        compact && "empty-state--compact",
      )}
      data-testid={testId}
      variants={stagger}
      initial="hidden"
      animate="show"
    >
      {art ? (
        <m.div className="empty-state__art" variants={rise} aria-hidden>
          {art}
        </m.div>
      ) : null}
      <m.p className="empty-state__title" variants={rise}>
        {title}
      </m.p>
      {children ? (
        <m.p className="empty-state__text" variants={rise}>
          {children}
        </m.p>
      ) : null}
      {body ? (
        <m.div className="empty-state__body" variants={rise}>
          {body}
        </m.div>
      ) : null}
      {actions ? (
        <m.div className="empty-state__actions" variants={rise}>
          {actions}
        </m.div>
      ) : null}
      {tips?.length ? (
        <m.ul className="empty-state__tips" variants={rise}>
          {tips.map((tip, i) => {
            const TipIcon = tip.icon;
            return (
              <li key={i} className="empty-state__tip">
                {TipIcon ? <TipIcon className="empty-state__tip-icon" /> : null}
                {tip.keys ? (
                  <kbd className="empty-state__kbd">{tip.keys}</kbd>
                ) : null}
                {tip.label}
              </li>
            );
          })}
        </m.ul>
      ) : null}
    </m.div>
  );
}

/** Inline code inside an empty state's text. */
export function EmptyCode({ children }: { children: ReactNode }) {
  return <code className="empty-state__code">{children}</code>;
}
