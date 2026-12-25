import type * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/**
 * A quiet icon button of the string builder's panel, named by its tooltip.
 *
 * @remarks
 * Status: stable — Type: primitive
 *
 * @example
 * ```tsx
 * <PanelAction label="Copy the result" testId="build-result-copy-button" onClick={copy}>
 *   <IconCopy aria-hidden />
 * </PanelAction>
 * ```
 */
export function PanelAction({
  label,
  testId,
  onClick,
  children,
}: {
  /** What it does; also its accessible name. */
  label: string;
  /** Lands on the button as its `data-testid`. */
  testId: string;
  /** Fires on a click, and on Enter or Space. */
  onClick: () => void;
  /** The icon. */
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={label}
          data-testid={testId}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}
