import "@/styles/swatch-picker.css";
import { IconColorSwatch } from "@tabler/icons-react";
import { colord } from "colord";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/cn";

/**
 * A labelled colour control shared by the `.color` and `.theme` panes: the
 * native picker, a text field that takes any CSS colour (`#hex`, `rgb()`,
 * `rgba()`, `hsl()`, names), and — when `palette` is given — a swatch
 * button that opens the palette to pick from.
 *
 * The native picker has no alpha channel, so picking there (or from the
 * palette) keeps the current alpha: a translucent token stays translucent.
 *
 * @param props.label - Visible label above the control.
 * @param props.testId - Base test id; parts derive `-picker-input`,
 *   `-text-input`, `-palette-button`, `-palette-<hex>-button`.
 * @param props.value - Current colour, any CSS form.
 * @param props.palette - `#rrggbb` swatches offered in a popover.
 * @param props.normalize - Turns a typed colour into the stored form; return
 *   null to reject it. Defaults to colord's validity check.
 * @param props.onChange - Called with each valid colour.
 * @param props.trailing - Extra controls after the text field (e.g. remove).
 */
export function ColorField({
  label,
  testId,
  value,
  palette,
  normalize = defaultNormalize,
  onChange,
  trailing,
}: {
  label: string;
  testId: string;
  value: string;
  palette?: readonly string[];
  normalize?: (value: string) => string | null;
  onChange: (value: string) => void;
  trailing?: React.ReactNode;
}) {
  const [draft, setDraft] = React.useState(value);
  React.useEffect(() => setDraft(value), [value]);
  const valid = normalize(draft) !== null;
  const current = colord(value);
  const alpha = current.isValid() ? current.alpha() : 1;
  const opaqueHex = current.isValid() ? current.alpha(1).toHex().slice(0, 7) : "#000000";

  /** `hex` with the current alpha carried over. */
  const pickHex = (hex: string) => {
    const next = normalize(colord(hex).alpha(alpha).toRgbString());
    if (next) onChange(next);
  };

  return (
    <div className="pane-field">
      <span className="pane-field__label">{label}</span>
      <div className="pane-field__row">
        <div className="pane-field__swatch-input">
          <input
            type="color"
            className="pane-field__color"
            aria-label={`${label} picker`}
            data-testid={`${testId}-picker-input`}
            value={opaqueHex}
            onChange={(e) => pickHex(e.target.value)}
          />
          <Input
            className={cn("pane-field__hex", !valid && "pane-field__hex--invalid")}
            aria-invalid={!valid || undefined}
            aria-label={`${label} value`}
            data-testid={`${testId}-text-input`}
            value={draft}
            spellCheck={false}
            onChange={(e) => {
              setDraft(e.target.value);
              const next = normalize(e.target.value);
              if (next) onChange(next);
            }}
            onBlur={() => setDraft(value)}
          />
        </div>
        {palette && palette.length > 0 ? (
          <SwatchPicker
            label={label}
            testId={testId}
            palette={palette}
            selected={opaqueHex}
            onPick={pickHex}
          />
        ) : null}
        {trailing}
      </div>
    </div>
  );
}

function defaultNormalize(value: string) {
  return colord(value.trim()).isValid() ? value.trim() : null;
}

/** Palette swatches in a popover; the one matching `selected` is marked. */
function SwatchPicker({
  label,
  testId,
  palette,
  selected,
  onPick,
}: {
  label: string;
  testId: string;
  palette: readonly string[];
  selected: string;
  onPick: (hex: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          className="swatch-picker__trigger"
          aria-label={`Pick ${label} from palette`}
          title="Pick from palette"
          data-testid={`${testId}-palette-button`}
        >
          <IconColorSwatch aria-hidden className="pane-icon" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="swatch-picker">
        <p className="swatch-picker__title">Palette</p>
        <div className="swatch-picker__grid">
          {[...new Set(palette)].map((hex) => (
            <button
              key={hex}
              type="button"
              className={cn(
                "swatch-picker__chip",
                hex === selected && "swatch-picker__chip--selected",
              )}
              style={{ backgroundColor: hex }}
              aria-label={hex}
              title={hex}
              data-testid={`${testId}-palette-${hex.slice(1)}-button`}
              onClick={() => {
                onPick(hex);
                setOpen(false);
              }}
            />
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
