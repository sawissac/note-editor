import { IconPlus, IconX } from "@tabler/icons-react";
import { Globe } from "lucide-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { NumberPop } from "@/components/craft/number-pop";
import { TextSwap } from "@/components/craft/swap";
import { useShake } from "@/components/craft/use-shake";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { DeviceGlyph } from "@/features/editors/responsive/DeviceGlyph";
import { SiteIcon } from "@/features/editors/responsive/SiteIcon";
import { exit, glide, pop, quick } from "@/lib/motion";
import { findDevice, QUICK_DEVICES } from "@/lib/responsive-devices";
import { readUrls, siteLabel } from "@/lib/responsive-doc";

type QuickId = (typeof QUICK_DEVICES)[number]["id"];

/**
 * Renders the form that adds websites to a `.responsive` file: one field that
 * takes one address or many, the addresses collected so far as chips, and
 * which screens each site starts with. Used on the start screen and in the
 * "+" popover of the site tabs.
 *
 * @remarks
 * Status: stable — Type: composite
 *
 * State & behavior: owns the text, the chips and the picked devices.
 * A comma, a space or "+" turns the text into a chip; pasted lists become a
 * chip each. Enter or the button opens everything, counting an address still
 * in the field. Text that is no address shakes the field and says so.
 *
 * Accessibility: the field is labelled, the error is a live `role="alert"`
 * linked with `aria-describedby`.
 *
 * Test ids (from `data-testid` as base): `-url-input`, `-add-button`,
 * `-<url>-remove-button`, `-<phone|tablet|laptop>-checkbox`, `-open-button`,
 * `-error-message`.
 *
 * CSS classes: `site-form` (`src/styles/responsive-pane.css`).
 *
 * Edge cases:
 * - No device ticked → the site opens on an empty board.
 * - The same address twice → one chip.
 *
 * @example
 * ```tsx
 * <SiteForm data-testid="site-form" onOpen={(urls, devices) => add(urls, devices)} />
 * ```
 */
export function SiteForm({
  onOpen,
  autoFocus = false,
  "data-testid": testId,
}: {
  /**
   * Fires when the form is sent with at least one valid address.
   * @param urls - full http(s) addresses, no duplicates
   * @param devices - device ids each site starts with
   */
  onOpen: (urls: string[], devices: string[]) => void;
  /**
   * Put the caret in the field on mount.
   * @defaultValue `false`
   */
  autoFocus?: boolean;
  /** Base of every test id in the form. */
  "data-testid": string;
}) {
  const [text, setText] = React.useState("");
  const [urls, setUrls] = React.useState<string[]>([]);
  const [error, setError] = React.useState("");
  const [picked, setPicked] = React.useState<ReadonlySet<QuickId>>(
    () => new Set(QUICK_DEVICES.map((quickPick) => quickPick.id)),
  );
  const [fieldRef, shake] = useShake<HTMLDivElement>();
  const errorId = React.useId();

  const refuse = (message: string) => {
    setError(message);
    shake();
  };

  /** Turns `value` into chips; what is no address stays in the field. */
  const take = (value: string): string[] | null => {
    const read = readUrls(value);
    const next = [...new Set([...urls, ...read.urls])];
    setUrls(next);
    setText(read.bad.join(" "));
    if (read.bad.length) {
      refuse(`“${read.bad[0]}” is not a web address. Try app.com.`);
      return null;
    }
    setError("");
    return next;
  };

  const open = () => {
    const all = take(text);
    if (!all) return;
    if (!all.length) {
      refuse("Add at least one web address first.");
      return;
    }
    onOpen(
      all,
      QUICK_DEVICES.filter((d) => picked.has(d.id)).map((d) => d.device),
    );
    setUrls([]);
  };

  const pending = readUrls(text).urls.filter((url) => !urls.includes(url));
  const count = urls.length + pending.length;

  return (
    <form
      className="site-form"
      data-testid={testId}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        open();
      }}
    >
      <div className="site-form__row">
        <div ref={fieldRef} className="site-form__field">
          <Input
            icon={Globe}
            value={text}
            autoFocus={autoFocus}
            inputMode="url"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            placeholder="yourapp.com or localhost:3000"
            aria-label="Web address"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            data-testid={`${testId}-url-input`}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError("");
            }}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing || !text.trim()) return;
              if (e.key !== "," && e.key !== " ") return;
              e.preventDefault();
              take(text);
            }}
            onPaste={(e) => {
              const pasted = e.clipboardData.getData("text");
              if (!/[\s,;]/.test(pasted.trim())) return;
              e.preventDefault();
              take(`${text} ${pasted}`);
            }}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          aria-label="Add another address"
          data-testid={`${testId}-add-button`}
          disabled={!text.trim()}
          onClick={() => take(text)}
        >
          <IconPlus aria-hidden />
        </Button>
      </div>

      <AnimatePresence initial={false}>
        {error ? (
          <m.p
            id={errorId}
            role="alert"
            className="site-form__error"
            data-testid={`${testId}-error-message`}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0, transition: quick }}
            exit={{ opacity: 0, transition: exit }}
          >
            {error}
          </m.p>
        ) : null}
      </AnimatePresence>

      {urls.length ? (
        <ul className="site-form__chips" aria-label="Sites to open">
          <AnimatePresence initial={false} mode="popLayout">
            {urls.map((url) => (
              <m.li
                key={url}
                layout
                className="site-form__chip"
                initial={{ opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.6, transition: exit }}
                transition={{ ...pop, opacity: quick, layout: glide }}
              >
                <SiteIcon url={url} />
                <span className="site-form__chip-name">{siteLabel(url)}</span>
                <button
                  type="button"
                  className="site-form__chip-remove"
                  aria-label={`Remove ${siteLabel(url)}`}
                  data-testid={`${testId}-${siteLabel(url)}-remove-button`}
                  onClick={() =>
                    setUrls((all) => all.filter((other) => other !== url))
                  }
                >
                  <IconX aria-hidden className="site-form__chip-icon" />
                </button>
              </m.li>
            ))}
          </AnimatePresence>
        </ul>
      ) : null}

      <fieldset className="site-form__screens">
        <legend className="site-form__legend">Start with</legend>
        {QUICK_DEVICES.map(({ id, label, device: deviceId }) => {
          const device = findDevice(deviceId, []);
          return (
            <label key={id} className="site-form__screen">
              <DeviceGlyph device={device} className="site-form__glyph" />
              <span className="site-form__screen-text">
                <span className="site-form__screen-label">{label}</span>
                <span className="site-form__screen-name">{device.name}</span>
              </span>
              <Checkbox
                checked={picked.has(id)}
                data-testid={`${testId}-${id}-checkbox`}
                onChange={(e) => {
                  const on = e.target.checked;
                  setPicked((before) => {
                    const next = new Set(before);
                    if (on) next.add(id);
                    else next.delete(id);
                    return next;
                  });
                }}
              />
            </label>
          );
        })}
      </fieldset>

      <Button type="submit" data-testid={`${testId}-open-button`}>
        <TextSwap id={count > 1 ? "many" : "one"}>
          {count > 1 ? (
            <>
              Open <NumberPop value={count} /> sites
            </>
          ) : (
            "Open site"
          )}
        </TextSwap>
      </Button>
    </form>
  );
}
