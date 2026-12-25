import {
  IconColumns2,
  IconDevices,
  IconPlus,
  IconSquare,
  IconX,
} from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { NumberPop } from "@/components/craft/number-pop";
import { IconSwap } from "@/components/craft/swap";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { SiteForm } from "@/features/editors/responsive/SiteForm";
import { SiteIcon } from "@/features/editors/responsive/SiteIcon";
import { ToolTip } from "@/features/editors/responsive/ToolTip";
import { cn } from "@/lib/cn";
import { exit, glide, pop, quick } from "@/lib/motion";
import { MAX_SHOWN, type Site, siteLabel } from "@/lib/responsive-doc";

/**
 * Renders the row of sites at the top of a `.responsive` file: a tab per
 * site, "+" to add more, the split switch and the button for the device
 * list.
 *
 * @remarks
 * Status: stable — Type: composite
 *
 * State & behavior: a tab shows its site in place of the active one, or
 * makes it the active one when it is already on view. The tab's split button
 * (or ⌘/Ctrl-click) puts the site beside the others, up to four. The pill
 * behind the active tab slides from tab to tab.
 *
 * Variants (per tab):
 * - on view — tinted.
 * - active — pill behind it.
 *
 * Accessibility: tabs are toggle buttons (`aria-pressed` = on view), since
 * several can be on; the active one is `aria-current`.
 *
 * Test ids: `responsive-tabs-list`, `responsive-tabs-<siteId>-button`,
 * `responsive-tabs-<siteId>-split-button`,
 * `responsive-tabs-<siteId>-close-button`, `responsive-tabs-add-button`,
 * `responsive-tabs-form` (base of {@link SiteForm}),
 * `responsive-tabs-split-button`, `responsive-tabs-devices-button`.
 *
 * CSS classes: `site-tabs`, `site-tabs__tab--shown`,
 * `site-tabs__tab--active` (`src/styles/responsive-pane.css`).
 *
 * @see {@link SiteBoard}
 */
export function SiteTabs({
  sites,
  shown,
  activeId,
  devicesOpen,
  onOpen,
  onShow,
  onBeside,
  onRemove,
  onSplit,
  onDevices,
}: {
  /** Every site of the file, in tab order. */
  sites: readonly Site[];
  /** Ids of the sites on view. */
  shown: readonly string[];
  /** The site being worked on. */
  activeId: string;
  /** Whether the device list is open. */
  devicesOpen: boolean;
  /** Fires with the "+" form's result; see {@link SiteForm}. */
  onOpen: React.ComponentProps<typeof SiteForm>["onOpen"];
  /**
   * Fires when a tab is pressed.
   * @param siteId - the tab's site
   */
  onShow: (siteId: string) => void;
  /**
   * Fires when a site is to go beside the others, or off view again.
   * @param siteId - the tab's site
   */
  onBeside: (siteId: string) => void;
  /**
   * Fires on a tab's close button.
   * @param siteId - the tab's site
   */
  onRemove: (siteId: string) => void;
  /** Fires on the split switch: sites side by side, or one alone. */
  onSplit: () => void;
  /** Fires on the device list's button. */
  onDevices: () => void;
}) {
  const [adding, setAdding] = React.useState(false);
  const pillId = React.useId();
  const listRef = React.useRef<HTMLUListElement>(null);
  const split = shown.length > 1;
  const full = shown.length >= MAX_SHOWN;

  React.useEffect(() => {
    listRef.current
      ?.querySelector("[aria-current='true']")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeId]);

  return (
    <div className="site-tabs">
      <m.ul
        ref={listRef}
        layoutScroll
        className="site-tabs__list"
        aria-label="Sites"
        data-testid="responsive-tabs-list"
      >
        <AnimatePresence initial={false} mode="popLayout">
          {sites.map((site) => {
            const on = shown.includes(site.id);
            const active = site.id === activeId;
            const label = siteLabel(site.url);
            const besideLabel = on ? "Take off view" : "Show beside";
            return (
              <m.li
                key={site.id}
                layout="position"
                className={cn(
                  "site-tabs__tab",
                  on && "site-tabs__tab--shown",
                  active && "site-tabs__tab--active",
                )}
                initial={{ opacity: 0, scale: 0.7 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.7, transition: exit }}
                transition={{ ...pop, opacity: quick, layout: glide }}
              >
                {active ? (
                  <m.span
                    aria-hidden
                    layoutId={pillId}
                    className="site-tabs__pill"
                    transition={glide}
                  />
                ) : null}
                <button
                  type="button"
                  className="site-tabs__main"
                  aria-pressed={on}
                  aria-current={active}
                  title={site.url}
                  data-testid={`responsive-tabs-${site.id}-button`}
                  onClick={(e) =>
                    e.metaKey || e.ctrlKey ? onBeside(site.id) : onShow(site.id)
                  }
                >
                  <SiteIcon url={site.url} />
                  <span className="site-tabs__name">{label}</span>
                  <span className="site-tabs__count">
                    <NumberPop value={site.screens.length} />
                  </span>
                </button>
                {sites.length > 1 && (on ? split : !full) ? (
                  <ToolTip
                    label={besideLabel}
                    keys="⌘/Ctrl click"
                    side="bottom"
                  >
                    <button
                      type="button"
                      className="site-tabs__action"
                      aria-label={`${besideLabel}: ${label}`}
                      data-testid={`responsive-tabs-${site.id}-split-button`}
                      onClick={() => onBeside(site.id)}
                    >
                      <IconSwap id={on ? "off" : "beside"}>
                        {on ? (
                          <IconSquare aria-hidden className="site-tabs__icon" />
                        ) : (
                          <IconColumns2
                            aria-hidden
                            className="site-tabs__icon"
                          />
                        )}
                      </IconSwap>
                    </button>
                  </ToolTip>
                ) : null}
                <ToolTip label="Remove site" side="bottom">
                  <button
                    type="button"
                    className="site-tabs__action"
                    aria-label={`Remove ${label}`}
                    data-testid={`responsive-tabs-${site.id}-close-button`}
                    onClick={() => onRemove(site.id)}
                  >
                    <IconX aria-hidden className="site-tabs__icon" />
                  </button>
                </ToolTip>
              </m.li>
            );
          })}
        </AnimatePresence>
      </m.ul>

      <Popover open={adding} onOpenChange={setAdding}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="responsive-tools__button"
            aria-label="Add sites"
            title="Add sites"
            data-testid="responsive-tabs-add-button"
          >
            <m.span
              className="responsive-tools__glyph"
              animate={{ rotate: adding ? 45 : 0 }}
              transition={pop}
            >
              <IconPlus aria-hidden className="responsive-tools__icon" />
            </m.span>
          </button>
        </PopoverTrigger>
        <PopoverContent align="start" className="site-tabs__popover">
          <SiteForm
            autoFocus
            data-testid="responsive-tabs-form"
            onOpen={(urls, devices) => {
              setAdding(false);
              onOpen(urls, devices);
            }}
          />
        </PopoverContent>
      </Popover>

      <div className="site-tabs__tools">
        <AnimatePresence initial={false}>
          {sites.length > 1 ? (
            <m.span
              key="split"
              className="responsive-tools__glyph"
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{
                opacity: 1,
                scale: 1,
                transition: { ...pop, opacity: quick },
              }}
              exit={{ opacity: 0, scale: 0.4, transition: exit }}
            >
              <ToolTip
                label={split ? "Show one site" : "Show sites side by side"}
                side="bottom"
              >
                <button
                  type="button"
                  className="responsive-tools__button"
                  aria-label={split ? "Show one site" : "Show side by side"}
                  data-testid="responsive-tabs-split-button"
                  onClick={onSplit}
                >
                  <IconSwap id={split ? "one" : "split"}>
                    {split ? (
                      <IconSquare
                        aria-hidden
                        className="responsive-tools__icon"
                      />
                    ) : (
                      <IconColumns2
                        aria-hidden
                        className="responsive-tools__icon"
                      />
                    )}
                  </IconSwap>
                </button>
              </ToolTip>
            </m.span>
          ) : null}
        </AnimatePresence>
        <ToolTip label="Devices" keys="N" side="bottom">
          <button
            type="button"
            className={cn(
              "site-tabs__devices",
              devicesOpen && "site-tabs__devices--open",
            )}
            aria-expanded={devicesOpen}
            data-testid="responsive-tabs-devices-button"
            onClick={onDevices}
          >
            <IconDevices aria-hidden className="site-tabs__icon" />
            <span className="site-tabs__devices-label">Devices</span>
          </button>
        </ToolTip>
      </div>
    </div>
  );
}
