import type * as React from "react";

import { Kbd } from "@/components/ui/kbd";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/**
 * Tooltip above a `.prompter` button, with its key when it has one.
 *
 * CSS: the key cap is `prompter-toolbar__kbd`
 * (`src/styles/prompter-pane.css`).
 */
export function PrompterTooltip({
  label,
  keys,
  children,
}: {
  /** What the button does. */
  label: string;
  /** Its keyboard shortcut, as shown on the key cap. */
  keys?: string;
  /** The button; must take a ref and props. */
  children: React.ReactElement;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="top">
        {label}
        {keys ? <Kbd className="prompter-toolbar__kbd">{keys}</Kbd> : null}
      </TooltipContent>
    </Tooltip>
  );
}
