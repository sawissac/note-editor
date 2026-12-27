import type * as React from "react";

import { cn } from "@/lib/cn";
import type { TabMode } from "@/store/tabs-slice";

/**
 * The placeholder of one file kind: the pane's real chrome (borders, panels,
 * column widths) with bones where its content goes. Gets the tab's mode, for
 * kinds that look different in edit and view.
 */
export type Shape = (mode: TabMode) => React.ReactNode;

/** A number is pixels, a string any CSS length (`"60%"`, `"12ch"`). */
type Size = number | string;

/** `count` items, for repeated rows. */
export function times<T>(count: number, item: (index: number) => T): T[] {
  return Array.from({ length: count }, (_, i) => item(i));
}

/**
 * One shimmering placeholder. Its look (height, radius) comes from the BEM
 * class of the shape it is in; `w` / `h` are for sizes that vary per item,
 * so repeated rows don't read as a stamped pattern.
 */
export function Bone({
  className,
  w,
  h,
}: {
  className?: string;
  w?: Size;
  h?: Size;
}) {
  return (
    <div
      aria-hidden
      className={cn("pane-skeleton__bone", className)}
      style={
        w === undefined && h === undefined ? undefined : { width: w, height: h }
      }
    />
  );
}

/**
 * A line of text as a bone: body text by default, `title` for a big heading,
 * `small` for captions and section labels.
 */
export function Line({
  w = "100%",
  size,
}: {
  w?: Size;
  size?: "title" | "small";
}) {
  return (
    <Bone
      w={w}
      className={cn(
        "pane-skeleton__line",
        size && `pane-skeleton__line--${size}`,
      )}
    />
  );
}

/** An input, select or full-width button: 32px high, fills its row. */
export function Field({ w }: { w?: Size }) {
  return <Bone w={w} className="pane-skeleton__field" />;
}

/**
 * Two areas with a divider, laid out like the app's resizable groups.
 *
 * - `auto` (default) is `PaneSplit`: side by side from `md` up, stacked below
 *   it, where the side column takes `stacked` of the height.
 * - `lg` is the same with the `lg` breakpoint.
 * - `x` is always side by side, `y` always stacked; `size` is then the side
 *   area's width or height.
 *
 * @param props.children - Exactly two nodes in visual order. Each one fills
 *   its area (`h-full`).
 * @param props.side - Which of the two has the fixed `size`. Default `"end"`.
 */
export function Split({
  children: [first, second],
  axis = "auto",
  side = "end",
  size = "20rem",
  stacked = "40%",
}: {
  children: [React.ReactNode, React.ReactNode];
  axis?: "auto" | "lg" | "x" | "y";
  side?: "start" | "end";
  size?: string;
  stacked?: string;
}) {
  const area = (node: React.ReactNode, fixed: boolean) => (
    <div
      className={
        fixed
          ? `pane-skeleton__split-side pane-skeleton__split-side--${axis}`
          : "pane-skeleton__split-main"
      }
    >
      {node}
    </div>
  );
  return (
    <div
      className={`pane-skeleton__split pane-skeleton__split--${axis}`}
      style={
        {
          "--split-size": size,
          "--split-stacked": stacked,
        } as React.CSSProperties
      }
    >
      {area(first, side === "start")}
      <span
        className={`pane-skeleton__divider pane-skeleton__divider--${axis}`}
      />
      {area(second, side === "end")}
    </div>
  );
}
