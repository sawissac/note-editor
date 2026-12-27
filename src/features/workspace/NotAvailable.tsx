import { ArrowLeft, Check, Copy, Share } from "lucide-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import {
  DESKTOP_MIN_WIDTH,
  useIsTouchDevice,
  useWindowWidth,
} from "@/lib/desktop-only";
import { WELCOME_HREF } from "@/lib/open-app";

/**
 * Full-screen screen shown where Bento can't run. It says what is missing
 * and offers the way on, which depends on the device:
 *
 * - phone or tablet: send the link to a computer (share sheet, or copy);
 * - desktop window narrower than {@link DESKTOP_MIN_WIDTH}: widen it, with a
 *   drawing of the window that grows along until it fits;
 * - touch mode while the app is open (a 2-in-1 folded over): go back to a
 *   mouse or trackpad. No links there: they would leave the open files.
 *
 * `main.tsx` renders it alone when the device isn't a desktop at boot (the
 * store and editors never load, and there is no `MotionProvider`: animate
 * with CSS only); `DesktopGate` lays it over the running app when the window
 * stops qualifying later. Both bring Bento back by themselves.
 *
 * CSS: BEM block `not-available` (`src/styles/not-available.css`).
 *
 * Test ids: `not-available-screen` (root), `not-available-title`,
 * `not-available-address`, `not-available-width-message`,
 * `not-available-share-button`, `not-available-share-message`,
 * `not-available-welcome-link`.
 *
 * @param props.appOpen - The app is running underneath, with files open.
 */
export function NotAvailable({ appOpen = false }: { appOpen?: boolean }) {
  const touch = useIsTouchDevice();
  return (
    <main className="not-available" data-testid="not-available-screen">
      {!touch ? (
        <TooNarrow appOpen={appOpen} />
      ) : appOpen ? (
        <Layout
          art={<WindowArt />}
          title="Bento needs a mouse or trackpad"
          message="This device is in touch mode. Switch back to a mouse or trackpad and Bento returns by itself. Your files are still open."
        />
      ) : (
        <OpenOnComputer />
      )}
    </main>
  );
}

/** The drawing beside (short screens) or above (all others) the words. */
function Layout({
  art,
  title,
  message,
  children,
}: {
  art: React.ReactNode;
  title: string;
  message: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="not-available__body">
      <div className="not-available__art">{art}</div>
      <div className="not-available__copy">
        <h1 className="not-available__title" data-testid="not-available-title">
          {title}
        </h1>
        <p className="not-available__message">{message}</p>
        {children}
      </div>
    </div>
  );
}

/**
 * A browser window with Bento packed inside (the logo's three compartments).
 *
 * @param props.address - Shown in the window's address bar, selectable.
 * @param props.width - The real window's width: draws the window to scale
 *   inside a dashed outline of the width Bento needs.
 */
function WindowArt({ address, width }: { address?: string; width?: number }) {
  const sizing = width !== undefined;
  const fit = sizing ? Math.min(width / DESKTOP_MIN_WIDTH, 1) : 1;
  return (
    <div
      className={cn(
        "not-available__stage",
        sizing && "not-available__stage--sizing",
      )}
    >
      <div className="not-available__window" style={{ width: `${fit * 100}%` }}>
        <div className="not-available__bar">
          <span className="not-available__dot" aria-hidden />
          <span className="not-available__dot" aria-hidden />
          <span className="not-available__dot" aria-hidden />
          {address ? (
            <span
              className="not-available__address"
              data-testid="not-available-address"
            >
              {address}
            </span>
          ) : null}
        </div>
        <div className="not-available__panes" aria-hidden>
          <span className="not-available__pane not-available__pane--main" />
          <span className="not-available__pane not-available__pane--side" />
          <span className="not-available__pane not-available__pane--extra" />
        </div>
      </div>
    </div>
  );
}

function TooNarrow({ appOpen }: { appOpen: boolean }) {
  const width = useWindowWidth();
  return (
    <Layout
      art={
        <>
          <WindowArt width={width} />
          <p
            className="not-available__width"
            data-testid="not-available-width-message"
          >
            <span className="not-available__width-now">{width} px</span> wide
            now, {DESKTOP_MIN_WIDTH} px needed
          </p>
        </>
      }
      title="Make this window wider"
      message={
        appOpen
          ? "Drag an edge or zoom out, and Bento comes back by itself. Your files are still open."
          : "Drag an edge or zoom out, and Bento opens by itself."
      }
    />
  );
}

function OpenOnComputer() {
  const [result, setResult] = React.useState<"copied" | "failed" | null>(null);
  const link = `${window.location.origin}/`;
  const canShare = typeof navigator.share === "function";

  const send = async () => {
    if (canShare) {
      try {
        await navigator.share({ title: "Bento", url: link });
        return;
      } catch (error) {
        // Closing the share sheet is a choice, not a failure.
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(link);
      setResult("copied");
    } catch {
      setResult("failed");
    }
  };

  const Icon = result === "copied" ? Check : canShare ? Share : Copy;
  return (
    <Layout
      art={<WindowArt address={window.location.host} />}
      title="Open Bento on a computer"
      message="Bento needs a mouse or trackpad and a wide window, so it doesn’t run on phones or tablets. Send the link to your computer to start."
    >
      <div className="not-available__actions">
        <Button
          size="lg"
          data-testid="not-available-share-button"
          onClick={() => void send()}
        >
          <Icon aria-hidden />
          {canShare ? "Send the link" : "Copy the link"}
        </Button>
        <Button asChild variant="outline" size="lg">
          <a href={WELCOME_HREF} data-testid="not-available-welcome-link">
            <ArrowLeft aria-hidden />
            Back to start page
          </a>
        </Button>
      </div>
      {/* Always there, so the words don't jump when it fills in. */}
      <p
        role="status"
        className="not-available__status"
        data-testid="not-available-share-message"
      >
        {result === "copied"
          ? "Link copied."
          : result === "failed"
            ? "Couldn’t copy the link. Type the address above on your computer."
            : null}
      </p>
    </Layout>
  );
}
