import { IconWorld } from "@tabler/icons-react";
import * as React from "react";

import { cn } from "@/lib/cn";

/**
 * Renders a site's own favicon, or a globe when it has none (or it cannot be
 * loaded). Sits beside the site's name in tabs, chips and the address bar.
 *
 * @remarks
 * Status: stable — Type: primitive
 *
 * State & behavior: remembers which address failed, so a new `url` gets its
 * own try. The icon is asked for at `/favicon.ico` of the site itself; no
 * third-party icon service is involved.
 *
 * Accessibility: decorative, `aria-hidden`.
 *
 * CSS classes: `site-icon` (`src/styles/responsive-pane.css`).
 *
 * @example
 * ```tsx
 * <SiteIcon url="https://example.com/" />
 * ```
 */
export function SiteIcon({
  url,
  className,
}: {
  /** The site's address. */
  url: string;
  /** Mixed onto the icon. */
  className?: string;
}) {
  const src = new URL("/favicon.ico", url).href;
  const [failed, setFailed] = React.useState<string | null>(null);
  return failed === src ? (
    <IconWorld aria-hidden className={cn("site-icon", className)} />
  ) : (
    <img
      src={src}
      alt=""
      aria-hidden
      draggable={false}
      referrerPolicy="no-referrer"
      className={cn("site-icon", className)}
      onError={() => setFailed(src)}
    />
  );
}
