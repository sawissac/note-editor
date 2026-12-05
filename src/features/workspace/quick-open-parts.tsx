import { IconCornerDownLeft, IconOption } from "@tabler/icons-react";
import { useCommandState } from "cmdk";
import { m } from "motion/react";
import * as React from "react";

import { SearchArt } from "@/components/empty-art";
import { EmptyState } from "@/components/empty-state";
import { CommandEmpty, CommandItem } from "@/components/ui/command";
import { Kbd } from "@/components/ui/kbd";
import { glide, quick } from "@/lib/motion";

/**
 * Pieces shared by every quick-open mode (`QuickOpen.tsx`) and the
 * argument commands (`QuickOpenTools.tsx`): result rows, highlights, the
 * empty state and the ⌥1…⌥9 quick-pick keys. CSS: BEM block `quick-open`.
 */

/** `text` with the characters at `indices` wrapped in a highlight. */
export function Highlight({
  text,
  indices,
}: {
  text: string;
  indices?: number[];
}) {
  if (!indices?.length) return <>{text}</>;
  const hit = new Set(indices);
  const parts: React.ReactNode[] = [];
  let i = 0;
  while (i < text.length) {
    const on = hit.has(i);
    let j = i;
    while (j < text.length && hit.has(j) === on) j++;
    const chunk = text.slice(i, j);
    parts.push(
      on ? (
        <mark key={i} className="quick-open__match">
          {chunk}
        </mark>
      ) : (
        chunk
      ),
    );
    i = j;
  }
  return <>{parts}</>;
}

/**
 * "Nothing here" for a mode: the app's shared {@link EmptyState} with the
 * looping {@link SearchArt} (a magnifier searching blank rows), a title that
 * echoes the query, a line on what to do, and optional actions. Its rows
 * rise in one after another; the art holds still under reduced motion.
 */
export function PaletteEmpty({
  title,
  hint,
  actions,
  testId,
}: {
  title: React.ReactNode;
  hint?: React.ReactNode;
  actions?: React.ReactNode;
  testId?: string;
}) {
  return (
    <CommandEmpty className="quick-open__empty">
      <EmptyState
        compact
        art={<SearchArt />}
        title={title}
        actions={actions}
        testId={testId}
      >
        {hint}
      </EmptyState>
    </CommandEmpty>
  );
}

/** `a/b/c.md` → `a/b`; a root entry shows nothing. */
export function parentOf(path: string) {
  return path.slice(0, Math.max(0, path.lastIndexOf("/")));
}

/** Rows past this index enter together, so a long list never trickles in. */
export const STAGGER_ROWS = 12;

/** Rows that get an ⌥1…⌥9 quick-pick key, top to bottom. */
export const QUICK_KEYS = 9;

export const IS_MAC =
  typeof navigator !== "undefined" && /mac/i.test(navigator.platform);

/** Each row's quick-pick number, by its cmdk value. */
export const QuickKeyContext = React.createContext<ReadonlyMap<string, number>>(
  new Map(),
);

/**
 * The values of the first enabled rows, in on-screen order. Read from the
 * DOM so every mode — `:link` and `:math` included — numbers exactly what
 * the user sees, without each list counting its own rows.
 */
export function quickKeyValues(list: HTMLElement | null): string[] {
  if (!list) return [];
  const values: string[] = [];
  for (const row of list.querySelectorAll<HTMLElement>("[cmdk-item]")) {
    if (values.length === QUICK_KEYS) break;
    const value = row.getAttribute("data-value");
    if (value && row.getAttribute("data-disabled") !== "true")
      values.push(value);
  }
  return values;
}

/** The ⌥ / Alt key cap: an icon on a Mac, a word elsewhere. */
export function AltKey() {
  return IS_MAC ? (
    <Kbd className="quick-open__cap">
      <IconOption aria-label="Option" className="quick-open__glyph" />
    </Kbd>
  ) : (
    <Kbd className="quick-open__cap quick-open__cap--wide">Alt</Kbd>
  );
}

/**
 * A result row. The selection fill is one shared motion element
 * (`layoutId`), so moving the selection — arrow keys, hover, a new ranking
 * while typing — glides it to the next row instead of jumping.
 *
 * Every row ends in a fixed-width trail: square ⌥ + N quick-pick caps (see
 * {@link quickKeyValues}), swapped for a ↵ cap on the selected row, so the
 * user always sees what Enter will act on and nothing shifts when it moves.
 *
 * `index` staggers the row's entrance. Leave it out for results that change
 * while typing, so they appear at once.
 */
export function PaletteItem({
  value,
  variant,
  index,
  style,
  children,
  ...props
}: Omit<React.ComponentProps<typeof CommandItem>, "className"> & {
  value: string;
  /** `card`: a tall row holding a block of its own (the `:math` answer). */
  variant?: "card";
  index?: number;
}) {
  const selected = useCommandState((s) => s.value === value.trim());
  const quickKey = React.useContext(QuickKeyContext).get(value.trim());
  const rowStyle =
    index === undefined
      ? style
      : ({
          ...style,
          "--quick-open-row": Math.min(index, STAGGER_ROWS),
        } as React.CSSProperties);
  return (
    <CommandItem
      value={value}
      className={
        variant
          ? `quick-open__item quick-open__item--${variant}`
          : "quick-open__item"
      }
      style={rowStyle}
      data-quick-key={quickKey}
      {...props}
    >
      {selected ? (
        <m.span
          aria-hidden
          layoutId="quick-open-highlight"
          transition={glide}
          className="quick-open__highlight"
        />
      ) : null}
      {children}
      {variant === "card" ? null : (
        <span aria-hidden className="quick-open__trail">
          {selected ? (
            <m.span
              className="quick-open__enter"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1, transition: quick }}
            >
              <IconCornerDownLeft className="quick-open__glyph" />
            </m.span>
          ) : quickKey ? (
            <>
              <AltKey />
              <Kbd className="quick-open__cap">{quickKey}</Kbd>
            </>
          ) : null}
        </span>
      )}
    </CommandItem>
  );
}

/** A part of a command's syntax line; the one being typed lights up. */
export function usagePart(active: boolean) {
  return active
    ? "quick-open__usage-part quick-open__usage-part--active"
    : "quick-open__usage-part";
}
