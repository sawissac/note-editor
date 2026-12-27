import { IconRefresh, IconWifiOff } from "@tabler/icons-react";
import * as React from "react";

import { saveAllOpenEditors } from "@/features/editors/pane-context";
import { isChunkLoadError } from "@/lib/chunk-error";
import { useOnline } from "@/lib/use-online";

/**
 * What a pane shows when its editor throws. A bug gets "Try again", which
 * re-renders the editor. A part of the app that failed to download (network
 * drop, or the app was updated while the window stayed open, as the desktop
 * app often does) can't be retried in place, so it gets "Reload app": open
 * editors save first, then the page reloads onto the current version.
 *
 * Offline it says so instead, and the button waits for the connection:
 * reloading without one would lose the whole app, not just this editor.
 *
 * CSS: BEM block `pane-error` (`src/styles/pane-error.css`).
 *
 * @param props.error - What the editor threw.
 * @param props.reset - Re-renders the editor.
 */
export function PaneError({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  const chunk = isChunkLoadError(error);
  const offline = !useOnline() && chunk;
  const [wasOffline, setWasOffline] = React.useState(offline);
  if (offline && !wasOffline) setWasOffline(true);
  const [reloading, setReloading] = React.useState(false);
  const reload = async () => {
    setReloading(true);
    await saveAllOpenEditors();
    window.location.reload();
  };

  if (!chunk) {
    return (
      <div role="alert" className="pane-error">
        <p
          className="pane-error__message"
          data-testid="editor-pane-error-message"
        >
          Something went wrong showing this file.
        </p>
        <button
          type="button"
          className="pane-error__button"
          data-testid="editor-pane-retry-button"
          onClick={reset}
        >
          <IconRefresh size={13} aria-hidden />
          Try again
        </button>
      </div>
    );
  }

  return (
    <div role="alert" className="pane-error">
      {offline ? (
        <>
          <IconWifiOff aria-hidden className="pane-error__icon" />
          <h2
            className="pane-error__title"
            data-testid="editor-pane-error-title"
          >
            You’re offline
          </h2>
        </>
      ) : null}
      <p
        className="pane-error__message"
        data-testid="editor-pane-error-message"
      >
        {offline
          ? "This editor hasn’t been downloaded yet. Your file is safe on this device, and you can keep working in the editors that are already open."
          : wasOffline
            ? "You’re back online. Reload the app to open this file."
            : "This editor couldn’t load. The app may have been updated, or the connection dropped."}
      </p>
      <button
        type="button"
        className="pane-error__button"
        data-testid="editor-pane-reload-button"
        disabled={reloading || offline}
        onClick={() => void reload()}
      >
        <IconRefresh size={13} aria-hidden />
        {offline
          ? "Waiting for connection…"
          : reloading
            ? "Reloading…"
            : "Reload app"}
      </button>
    </div>
  );
}
