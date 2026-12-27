import { RotateCw, TriangleAlert, WifiOff } from "lucide-react";
import { useState } from "react";

import { isChunkLoadError } from "@/lib/chunk-error";
import { useOnline } from "@/lib/use-online";

/**
 * Full-screen screen shown when the app itself breaks: a render error that
 * reached the root boundary in `main.tsx`, or a boot step that failed.
 * Without it React unmounts everything and the window is left blank (black
 * in a dark theme), which in the desktop app has no way out.
 *
 * "Try again" re-renders the app in place (the store, and so every open
 * tab, survives). It is left out when retrying can't help: at boot (no app
 * to re-render) and when a part of the app failed to download (the browser
 * keeps the failed import). "Reload app" always works: edits already reach
 * storage as they are typed, and the reload fetches the current version.
 * When a download failed because there is no connection, the screen says so
 * and the button waits for it: an offline reload would find no app at all.
 *
 * @param props.error - What broke; its message is shown for bug reports.
 * @param props.reset - Re-renders the app. Omit to offer only a reload.
 *
 * Test ids: `app-crash-screen` (root), `app-crash-retry-button`,
 * `app-crash-reload-button`.
 */
export function AppCrash({
  error,
  reset,
}: {
  error: unknown;
  reset?: () => void;
}) {
  const [reloading, setReloading] = useState(false);
  const chunk = isChunkLoadError(error);
  const offline = !useOnline() && chunk;
  const canRetry = Boolean(reset) && !chunk;
  const detail = error instanceof Error ? error.message : String(error);

  return (
    <main className="app-crash" role="alert" data-testid="app-crash-screen">
      {offline ? (
        <WifiOff className="app-crash__icon" aria-hidden />
      ) : (
        <TriangleAlert className="app-crash__icon" aria-hidden />
      )}
      <h1 className="app-crash__title">
        {offline ? "You’re offline" : "Something went wrong"}
      </h1>
      <p className="app-crash__message">
        {offline
          ? "Bento needs a connection to finish loading. Your files are safe on this device."
          : chunk
            ? "Part of Bento couldn’t load. The app may have been updated, or the connection dropped."
            : "Bento hit an error and stopped drawing. Your files are saved."}
      </p>
      {detail && !offline ? (
        <code className="app-crash__detail">{detail}</code>
      ) : null}
      <div className="app-crash__actions">
        {canRetry ? (
          <button
            type="button"
            className="app-crash__button app-crash__button--primary"
            data-testid="app-crash-retry-button"
            onClick={reset}
          >
            <RotateCw size={14} aria-hidden />
            Try again
          </button>
        ) : null}
        <button
          type="button"
          className={
            canRetry
              ? "app-crash__button"
              : "app-crash__button app-crash__button--primary"
          }
          data-testid="app-crash-reload-button"
          disabled={reloading || offline}
          onClick={() => {
            setReloading(true);
            window.location.reload();
          }}
        >
          {canRetry ? null : <RotateCw size={14} aria-hidden />}
          {offline
            ? "Waiting for connection…"
            : reloading
              ? "Reloading…"
              : "Reload app"}
        </button>
      </div>
    </main>
  );
}
