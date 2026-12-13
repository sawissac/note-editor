import type * as React from "react";

import { cn } from "@/lib/cn";

/**
 * "Learn more" link: on hover or keyboard focus the underline draws in
 * from the left while the chevron grows a shaft and steps forward into an
 * arrow. The focus ring stays as it is.
 *
 * @param props.href - Destination.
 * @param props.external - Opens in a new tab (`noreferrer`).
 * @param props.children - The link text.
 * @param props.className - Mixed onto the `<a>` (spacing in its context).
 * @param props["data-testid"] - Lands on the `<a>`.
 *
 * CSS: BEM block `learn-more` (`src/styles/craft.css`). The `group/learn-more`
 * marker lets its arrow follow the link's own hover.
 */
export function LearnMore({
  href,
  external = false,
  children,
  className,
  "data-testid": testId,
}: {
  href: string;
  external?: boolean;
  children: React.ReactNode;
  className?: string;
  "data-testid"?: string;
}) {
  return (
    <a
      href={href}
      className={cn("learn-more group/learn-more", className)}
      data-testid={testId}
      {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
    >
      <span className="learn-more__label">{children}</span>
      <svg viewBox="0 0 16 16" aria-hidden className="learn-more__arrow">
        <path className="learn-more__shaft" d="M3 8h8.5" />
        <path className="learn-more__head" d="M8.5 4.5 12 8l-3.5 3.5" />
      </svg>
    </a>
  );
}
