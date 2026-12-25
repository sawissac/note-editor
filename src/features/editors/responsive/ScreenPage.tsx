import { IconAppWindow, IconRefresh, IconWorldOff } from "@tabler/icons-react";
import { AnimatePresence, m } from "motion/react";
import * as React from "react";

import { LearnMore } from "@/components/craft/learn-more";
import { ShimmerText } from "@/components/craft/shimmer-text";
import { useShake } from "@/components/craft/use-shake";
import {
  openWindow,
  useBoard,
} from "@/features/editors/responsive/board-context";
import { SiteIcon } from "@/features/editors/responsive/SiteIcon";
import { enter, EASE_STANDARD } from "@/lib/motion";
import { siteLabel } from "@/lib/responsive-doc";

/** Slow trackers can hold `load` back long after the page is usable. */
const PATIENCE_MS = 5000;

/**
 * What a framed site may do: run, keep its own storage, send forms, open
 * windows and downloads. Left out on purpose: `allow-top-navigation`, so no
 * site can send the whole app to another page.
 */
const SANDBOX = [
  "allow-same-origin",
  "allow-scripts",
  "allow-forms",
  "allow-modals",
  "allow-popups",
  "allow-popups-to-escape-sandbox",
  "allow-downloads",
  "allow-pointer-lock",
  "allow-storage-access-by-user-activation",
].join(" ");

/**
 * Renders the live website inside a device: the page itself, a shimmering
 * cover until it has loaded, or a notice when the site refuses to be shown
 * inside another page. Lives inside {@link ScreenCard}.
 *
 * @remarks
 * Status: stable — Type: composite
 *
 * State & behavior: starts loading at once, while the board asks whether the
 * site may be framed at all. The cover lifts when both are answered (or
 * after five seconds, for pages that never finish loading). Key it by
 * address and reload count: a new key is a fresh page, and unlike changing
 * `src` it adds nothing to the browser's Back history.
 *
 * Variants:
 * - loading — site icon and shimmering "Opening app.com".
 * - ready — the page, fully interactive.
 * - refused — why, a window the size of the device, and "Try anyway".
 *
 * Accessibility: the frame is titled "app.com on iPhone 17"; the notice is
 * `role="alert"`.
 *
 * Test ids: `responsive-screen-<screenId>-page`, `…-loading-message`,
 * `…-refused-message`, `…-window-button`, `…-force-button`,
 * `…-learn-more-link`.
 *
 * CSS classes: `screen-page` (`src/styles/responsive-pane.css`).
 *
 * @example
 * ```tsx
 * <ScreenPage key={`${url}|0`} screenId="a1" device="iPhone 17" width={402} height={874} />
 * ```
 */
export function ScreenPage({
  screenId,
  device,
  width,
  height,
}: {
  /** Id of the screen it fills; also on the frame, so focus can be traced. */
  screenId: string;
  /** The device's name, for the frame's title. */
  device: string;
  /** Page width in CSS px, for the window it can be opened in. */
  width: number;
  /** Page height in CSS px. */
  height: number;
}) {
  const { url, verdict, forced } = useBoard();
  const [loaded, setLoaded] = React.useState(false);
  React.useEffect(() => {
    const timer = setTimeout(() => setLoaded(true), PATIENCE_MS);
    return () => clearTimeout(timer);
  }, []);

  const name = siteLabel(url);
  const refused = !forced && verdict !== null && verdict !== "ok";
  if (refused) {
    return <Refusal screenId={screenId} width={width} height={height} />;
  }
  const waiting = !loaded || (!forced && verdict === null);

  return (
    <>
      <iframe
        className="screen-page"
        src={url}
        title={`${name} on ${device}`}
        sandbox={SANDBOX}
        allow="clipboard-write; fullscreen; web-share"
        data-screen={screenId}
        data-testid={`responsive-screen-${screenId}-page`}
        onLoad={() => setLoaded(true)}
      />
      <AnimatePresence>
        {waiting ? (
          <m.div
            key="wait"
            className="screen-page__cover"
            data-testid={`responsive-screen-${screenId}-loading-message`}
            exit={{
              opacity: 0,
              filter: "blur(8px)",
              transition: { duration: 0.36, ease: EASE_STANDARD },
            }}
          >
            <SiteIcon url={url} className="screen-page__icon" />
            <ShimmerText className="screen-page__status">
              Opening {name}
            </ShimmerText>
          </m.div>
        ) : null}
      </AnimatePresence>
    </>
  );
}

/** Why there is no page here, and the ways to see it all the same. */
function Refusal({
  screenId,
  width,
  height,
}: {
  screenId: string;
  width: number;
  height: number;
}) {
  const { url, verdict, force } = useBoard();
  const [ref, shake] = useShake<HTMLDivElement>();
  React.useEffect(() => shake(), [shake]);
  const testId = `responsive-screen-${screenId}`;

  return (
    <div className="screen-page__cover screen-page__cover--refused">
      <m.div
        className="screen-page__notice"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: enter }}
      >
        <div
          ref={ref}
          role="alert"
          className="screen-page__reason"
          data-testid={`${testId}-refused-message`}
        >
          <IconWorldOff aria-hidden className="screen-page__sign" />
          <p className="screen-page__title">
            {verdict === "insecure"
              ? "This address is not secure"
              : `${new URL(url).host} can’t be shown here`}
          </p>
          <p className="screen-page__text">
            {verdict === "insecure"
              ? "It starts with http, and browsers don’t show http pages inside a secure app. Try https, or open it in a window."
              : "The site doesn’t let other pages show it. You can still use it in a window of this size."}
          </p>
        </div>
        <button
          type="button"
          className="screen-page__action screen-page__action--main"
          data-testid={`${testId}-window-button`}
          onClick={() => openWindow(url, width, height)}
        >
          <IconAppWindow aria-hidden className="screen-page__action-icon" />
          Open in a window
        </button>
        <button
          type="button"
          className="screen-page__action"
          data-testid={`${testId}-force-button`}
          onClick={force}
        >
          <IconRefresh aria-hidden className="screen-page__action-icon" />
          Try anyway
        </button>
        <LearnMore
          external
          href="https://developer.mozilla.org/docs/Web/HTTP/Reference/Headers/X-Frame-Options"
          className="screen-page__more"
          data-testid={`${testId}-learn-more-link`}
        >
          Why sites do this
        </LearnMore>
      </m.div>
    </div>
  );
}
