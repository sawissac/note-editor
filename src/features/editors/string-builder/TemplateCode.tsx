import * as React from "react";

import { cn } from "@/lib/cn";
import { parseTemplate } from "@/lib/string-template";

/**
 * Template code, coloured the way the editor colours it: the same parser and
 * the same classes, so the guide always matches what the user will see.
 *
 * @remarks
 * CSS classes: BEM block `template-code`
 * (`src/styles/string-builder.css`), here always with
 * `template-code--listed`; the editor's decorations use the block without it.
 *
 * @example
 * ```tsx
 * <TemplateCode code="{{ number(1, 100) }}" />
 * <TemplateCode code={'{{ "x" | upper }}'} from={7} to={14} />
 * ```
 */
export function TemplateCode({
  code,
  from = 0,
  to = code.length,
  className,
}: {
  /** A whole template, so it can be read. */
  code: string;
  /**
   * First character shown.
   * @defaultValue `0`
   */
  from?: number;
  /** Character to stop before; the end of `code` when absent. */
  to?: number;
  /** Mixed onto the root. */
  className?: string;
}) {
  const parts = React.useMemo(() => {
    const tokens = parseTemplate(code)
      .tokens.filter((token) => token.start >= from && token.end <= to)
      .sort((a, b) => a.start - b.start);
    const out: React.ReactNode[] = [];
    let at = from;
    for (const { start, end, kind } of tokens) {
      if (start > at) out.push(code.slice(at, start));
      out.push(
        <span
          key={start}
          className={cn(
            "template-code__token",
            `template-code__token--kind-${kind}`,
          )}
        >
          {code.slice(start, end)}
        </span>,
      );
      at = end;
    }
    out.push(code.slice(at, to));
    return out;
  }, [code, from, to]);
  return (
    <code className={cn("template-code", "template-code--listed", className)}>
      {parts}
    </code>
  );
}
