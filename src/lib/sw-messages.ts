/**
 * Messages between the service worker (`src/sw.ts`) and the page. Shared by
 * both builds, so keep it free of DOM and worker globals.
 */

/** Type tag of {@link SwProgressMessage}. */
export const SW_PROGRESS = "bento:sw-progress";

/**
 * Posted to every open tab while a new version of the app installs:
 * `done` of `total` files are in the offline cache. Files unchanged since
 * the last version count as done right away.
 */
export type SwProgressMessage = {
  type: typeof SW_PROGRESS;
  done: number;
  total: number;
};

export function isSwProgress(data: unknown): data is SwProgressMessage {
  return (
    typeof data === "object" &&
    data !== null &&
    (data as { type?: unknown }).type === SW_PROGRESS
  );
}
