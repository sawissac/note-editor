import type * as React from "react";

import { cn } from "@/lib/cn";

/**
 * Shimmer text: a band of the palette's brightest ink sweeps across the
 * words, rests, and sweeps again — "working on it" without a spinner.
 * The text keeps its own colour between passes; under reduced motion it
 * is plain text.
 *
 * @param props.children - The words (keep it short: "Thinking", "Saving…").
 * @param props.className - Mixed onto the span (font, colour).
 *
 * CSS: BEM block `shimmer-text` (`src/styles/craft.css`).
 */
export function ShimmerText({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <span className={cn("shimmer-text", className)}>{children}</span>;
}
