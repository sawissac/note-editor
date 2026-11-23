import "@/styles/tex-view.css";
import * as React from "react";

import { cn } from "@/lib/cn";
import { renderTex, useKatex } from "@/lib/katex";

/**
 * LaTeX typeset with KaTeX (loaded on first use). While KaTeX loads, or when
 * the LaTeX does not parse, the source shows in monospace — with the
 * reason underneath in the error case.
 *
 * CSS block: `tex-view` (`src/styles/tex-view.css`).
 *
 * @param props.tex - The LaTeX source.
 * @param props.display - Display (block, centred) instead of inline math.
 * @param props.className - Extra classes on the root.
 * @param props.data-testid - Test id on the root.
 */
export function TexView({
  tex,
  display = false,
  className,
  "data-testid": testId,
}: {
  tex: string;
  display?: boolean;
  className?: string;
  "data-testid"?: string;
}) {
  const katex = useKatex();
  const result = React.useMemo(
    () => (katex ? renderTex(katex, tex, display) : null),
    [katex, tex, display],
  );
  const Root = display ? "div" : "span";
  if (!result || !result.ok) {
    return (
      <Root
        className={cn("tex-view", display && "tex-view--display", className)}
        data-testid={testId}
      >
        <code className="tex-view__source">{tex}</code>
        {result && !result.ok && (
          <span className="tex-view__error">{result.error}</span>
        )}
      </Root>
    );
  }
  return (
    <Root
      className={cn("tex-view", display && "tex-view--display", className)}
      data-testid={testId}
      // KaTeX output, rendered with `trust: false`.
      dangerouslySetInnerHTML={{ __html: result.html }}
    />
  );
}
