import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/cn";
import * as ui from "@/lib/ui-styles";

type PaneBarButtonProps = Omit<
  React.ComponentProps<typeof Button>,
  "title" | "aria-label" | "variant" | "size" | "asChild"
> & {
  /** What the button does, in a few words: its tooltip and its name. */
  label: string;
  /** A second line in the tooltip: a shortcut, or what exactly happens. */
  hint?: string;
  /** The one primary action of the bar: filled with the accent. */
  solid?: boolean;
  /** The icon. Its size is set by the button. */
  children: React.ReactNode;
};

/**
 * A file-bar button: an icon alone, named by a tooltip on hover and keyboard
 * focus. Every editor's {@link FileBarSlot} uses it, so the bar fits narrow
 * panes and its buttons look the same everywhere.
 *
 * Disabled, it stays hoverable and focusable (`aria-disabled`), since the
 * tooltip is the only place that says what the button is. It can also be a
 * menu's trigger (`<DropdownMenuTrigger asChild>`).
 *
 * Give feedback through the icon ("copied" turns it into a check) and the
 * label; pass a toggle's state as `aria-pressed` and `data-active`.
 *
 * Test ids: none of its own; pass `data-testid`.
 *
 * CSS: `ui.paneToolbarBtn` / `ui.paneToolbarSolidBtn` with
 * `ui.paneToolbarIcon`; the tooltip is the BEM block `pane-bar-tip`
 * (`src/styles/pane-controls.css`).
 *
 * @example
 * ```tsx
 * <PaneBarButton
 *   label={copied ? "Copied" : "Copy CSS"}
 *   hint="The theme as --app-* variables"
 *   data-testid="theme-pane-copy-css-button"
 *   onClick={copyCss}
 * >
 *   {copied ? <IconCheck aria-hidden /> : <IconCopy aria-hidden />}
 * </PaneBarButton>
 * ```
 */
export function PaneBarButton({
  label,
  hint,
  solid = false,
  disabled = false,
  className,
  children,
  onClick,
  onPointerDown,
  onKeyDown,
  ...props
}: PaneBarButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        asChild
        // A closing menu hands the focus back to its trigger: no tooltip
        // then, only for a focus that came from the keyboard.
        onFocus={(e) => {
          if (!e.currentTarget.matches(":focus-visible")) e.preventDefault();
        }}
      >
        <Button
          type="button"
          {...props}
          variant={solid ? "default" : "outline"}
          size="sm"
          aria-label={label}
          aria-disabled={disabled || undefined}
          className={cn(
            solid ? ui.paneToolbarSolidBtn : ui.paneToolbarBtn,
            ui.paneToolbarIcon,
            className,
          )}
          onClick={disabled ? undefined : onClick}
          onPointerDown={disabled ? undefined : onPointerDown}
          onKeyDown={disabled ? undefined : onKeyDown}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        <span className="pane-bar-tip">
          <span className="pane-bar-tip__label">{label}</span>
          {hint ? <span className="pane-bar-tip__hint">{hint}</span> : null}
        </span>
      </TooltipContent>
    </Tooltip>
  );
}
