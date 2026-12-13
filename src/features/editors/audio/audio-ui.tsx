import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { formatTime, parseTime } from "@/lib/audio-project";
import { cn } from "@/lib/cn";
import * as ui from "@/lib/ui-styles";

/**
 * Small building blocks shared by the audio pane. None of them owns a test
 * id: callers pass theirs in (`testId`), so ids stay prefixed by the
 * component the control lives in.
 */

/** Icon-only file-bar button with a tooltip naming it. */
export function BarIconButton({
  label,
  testId,
  disabled,
  onClick,
  children,
}: {
  label: string;
  testId: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={label}
          data-testid={testId}
          disabled={disabled}
          className={cn(ui.paneToolbarBtn, "audio-pane__bar-icon")}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * A time field (`1:23.456`, or plain seconds such as `0.5`). Commits on
 * Enter or blur, capped at `max`; an unreadable entry snaps back.
 */
export function TimeField({
  label,
  testId,
  value,
  max,
  onCommit,
}: {
  label: string;
  testId: string;
  value: number;
  max: number;
  onCommit: (seconds: number) => void;
}) {
  const [draft, setDraft] = React.useState(formatTime(value));
  React.useEffect(() => setDraft(formatTime(value)), [value]);
  const commit = () => {
    const parsed = parseTime(draft);
    if (parsed === null) {
      setDraft(formatTime(value));
      return;
    }
    const next = Math.max(0, Math.min(max, parsed));
    if (Math.abs(next - value) < 0.0005) setDraft(formatTime(value));
    else onCommit(next);
  };
  return (
    <label className="pane-field">
      <span className="pane-field__label">{label}</span>
      <Input
        inputMode="decimal"
        data-testid={testId}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
        }}
      />
    </label>
  );
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}
