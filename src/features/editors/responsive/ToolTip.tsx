import type * as React from "react";

import { Kbd } from "@/components/ui/kbd";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/**
 * Renders a tooltip that names an icon button of the `.responsive` editor,
 * with its key when it has one.
 *
 * @remarks
 * Status: stable — Type: composite
 *
 * Composition: wraps one button, which must take a ref and props.
 *
 * Accessibility: the button still needs its own `aria-label`; the tooltip
 * only describes it.
 *
 * CSS classes: `responsive-tools__kbd` (`src/styles/responsive-pane.css`).
 *
 * @example
 * ```tsx
 * <ToolTip label="Move" keys="H"><button type="button">…</button></ToolTip>
 * ```
 */
export function ToolTip({
  label,
  keys,
  side = "top",
  children,
}: {
  /** What the button does. */
  label: string;
  /** Its keyboard shortcut, as shown on the key cap. */
  keys?: string;
  /**
   * Which side of the button it opens on.
   * @defaultValue `"top"`
   */
  side?: "top" | "bottom";
  /** The button. */
  children: React.ReactElement;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side={side}>
        {label}
        {keys ? <Kbd className="responsive-tools__kbd">{keys}</Kbd> : null}
      </TooltipContent>
    </Tooltip>
  );
}
