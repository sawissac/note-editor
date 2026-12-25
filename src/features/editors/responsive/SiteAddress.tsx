import {
  IconCopy,
  IconExternalLink,
  IconRefresh,
  IconX,
} from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { SuccessCheck } from "@/components/craft/success-check";
import { IconSwap } from "@/components/craft/swap";
import { useShake } from "@/components/craft/use-shake";
import { SiteIcon } from "@/features/editors/responsive/SiteIcon";
import { ToolTip } from "@/features/editors/responsive/ToolTip";
import { cn } from "@/lib/cn";
import { EASE_SMOOTH, exit, pop, quick } from "@/lib/motion";
import { readUrl } from "@/lib/responsive-doc";

/** The address as read at a glance: no `https://`, no closing slash. */
const shortUrl = (url: string) =>
  url.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, "");

/**
 * Renders the address bar at the top of a site's board: the address, which
 * can be typed over, and buttons to reload every screen, copy the address
 * and open it in a browser tab. In a split it also has the button that takes
 * the site off view.
 *
 * @remarks
 * Status: stable — Type: composite
 *
 * State & behavior: shows the short form of the address and the full one
 * while it is edited. Enter goes there, Escape or leaving the field puts the
 * old one back. An invalid address shakes the bar and keeps the text.
 *
 * Accessibility: the field is named "Address of this site"; an invalid
 * address sets `aria-invalid`.
 *
 * Test ids: `responsive-site-<siteId>-address`, `…-url-input`,
 * `…-reload-button`, `…-copy-button`, `…-visit-button`, `…-hide-button`.
 *
 * CSS classes: `site-address`, `site-address--invalid`
 * (`src/styles/responsive-pane.css`).
 *
 * @example
 * ```tsx
 * <SiteAddress siteId="a1" url={site.url} onUrl={go} onReload={reload} />
 * ```
 */
export function SiteAddress({
  siteId,
  url,
  onUrl,
  onReload,
  onHide,
}: {
  /** Id of the site, for the test ids. */
  siteId: string;
  /** The address now. */
  url: string;
  /**
   * Fires when a different valid address is entered.
   * @param url - full http(s) address
   */
  onUrl: (url: string) => void;
  /** Fires on the reload button, and on Enter with the address unchanged. */
  onReload: () => void;
  /** Takes the site off view. Its button shows only when this is given. */
  onHide?: () => void;
}) {
  const [draft, setDraft] = React.useState<string | null>(null);
  const [invalid, setInvalid] = React.useState(false);
  const [spins, setSpins] = React.useState(0);
  const [copied, setCopied] = React.useState(false);
  const [barRef, shake] = useShake<HTMLFormElement>();
  const inputRef = React.useRef<HTMLInputElement>(null);
  const testId = `responsive-site-${siteId}`;

  React.useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1600);
    return () => clearTimeout(timer);
  }, [copied]);

  const reload = () => {
    setSpins((n) => n + 1);
    onReload();
  };

  const go = () => {
    const next = readUrl(draft ?? url);
    if (!next) {
      setInvalid(true);
      shake();
      return;
    }
    if (next === url) reload();
    else onUrl(next);
    inputRef.current?.blur();
  };

  return (
    <form
      ref={barRef}
      className={cn("site-address", invalid && "site-address--invalid")}
      data-testid={`${testId}-address`}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        go();
      }}
    >
      <SiteIcon url={url} />
      <input
        ref={inputRef}
        className="site-address__input"
        value={draft ?? shortUrl(url)}
        inputMode="url"
        autoCapitalize="none"
        autoComplete="off"
        spellCheck={false}
        aria-label="Address of this site"
        aria-invalid={invalid}
        data-testid={`${testId}-url-input`}
        onFocus={(e) => {
          const field = e.currentTarget;
          setDraft(url);
          requestAnimationFrame(() => field.select());
        }}
        onBlur={() => {
          setDraft(null);
          setInvalid(false);
        }}
        onChange={(e) => {
          setDraft(e.target.value);
          setInvalid(false);
        }}
        onKeyDown={(e) => {
          if (e.key !== "Escape") return;
          e.stopPropagation();
          e.currentTarget.blur();
        }}
      />
      <ToolTip label="Reload every screen" side="bottom">
        <button
          type="button"
          className="responsive-tools__button"
          aria-label="Reload every screen"
          data-testid={`${testId}-reload-button`}
          onClick={reload}
        >
          <m.span
            className="responsive-tools__glyph"
            animate={{ rotate: spins * 360 }}
            transition={{ duration: 0.6, ease: EASE_SMOOTH }}
          >
            <IconRefresh aria-hidden className="responsive-tools__icon" />
          </m.span>
        </button>
      </ToolTip>
      <span className="site-address__extra">
        <ToolTip label={copied ? "Copied" : "Copy address"} side="bottom">
          <button
            type="button"
            className="responsive-tools__button"
            aria-label={copied ? "Address copied" : "Copy address"}
            data-testid={`${testId}-copy-button`}
            onClick={() =>
              void navigator.clipboard.writeText(url).then(
                () => setCopied(true),
                () => shake(),
              )
            }
          >
            <IconSwap id={copied ? "done" : "copy"}>
              {copied ? (
                <SuccessCheck className="responsive-tools__icon" />
              ) : (
                <IconCopy aria-hidden className="responsive-tools__icon" />
              )}
            </IconSwap>
          </button>
        </ToolTip>
        <ToolTip label="Open in a browser tab" side="bottom">
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="responsive-tools__button"
            aria-label="Open in a browser tab"
            data-testid={`${testId}-visit-button`}
          >
            <IconExternalLink aria-hidden className="responsive-tools__icon" />
          </a>
        </ToolTip>
      </span>
      <AnimatePresence initial={false}>
        {onHide ? (
          <m.span
            key="hide"
            className="responsive-tools__glyph"
            initial={{ opacity: 0, scale: 0.4 }}
            animate={{
              opacity: 1,
              scale: 1,
              transition: { ...pop, opacity: quick },
            }}
            exit={{ opacity: 0, scale: 0.4, transition: exit }}
          >
            <ToolTip label="Take off view" side="bottom">
              <button
                type="button"
                className="responsive-tools__button"
                aria-label="Take off view"
                data-testid={`${testId}-hide-button`}
                onClick={onHide}
              >
                <IconX aria-hidden className="responsive-tools__icon" />
              </button>
            </ToolTip>
          </m.span>
        ) : null}
      </AnimatePresence>
    </form>
  );
}
