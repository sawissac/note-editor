import * as React from "react";

type Katex = typeof import("katex").default;

let loading: Promise<Katex> | null = null;

/** KaTeX and its stylesheet, fetched once on first use (out of the entry chunk). */
export function loadKatex(): Promise<Katex> {
  loading ??= Promise.all([
    import("katex"),
    import("katex/dist/katex.min.css"),
  ])
    .then(([module]) => module.default)
    .catch((error: unknown) => {
      // Offline or a stale deploy: forget the failure so a later render
      // tries again; until then formulas show as source.
      loading = null;
      throw error;
    });
  return loading;
}

/** KaTeX once it has loaded, else null (and starts the load). */
export function useKatex(): Katex | null {
  const [katex, setKatex] = React.useState<Katex | null>(null);
  React.useEffect(() => {
    let live = true;
    loadKatex().then(
      (k) => {
        if (live) setKatex(() => k);
      },
      () => {
        // TexView keeps showing the LaTeX source.
      },
    );
    return () => {
      live = false;
    };
  }, []);
  return katex;
}

export type TexResult =
  { ok: true; html: string } | { ok: false; error: string };

/**
 * `tex` typeset as HTML. Untrusted commands (`\href`, `\url`, …) stay off —
 * KaTeX's default `trust: false` — so a file can't inject links or HTML.
 */
export function renderTex(
  katex: Katex,
  tex: string,
  displayMode: boolean,
): TexResult {
  try {
    return {
      ok: true,
      html: katex.renderToString(tex, {
        displayMode,
        throwOnError: true,
        strict: "ignore",
        output: "htmlAndMathml",
      }),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, error: message.replace(/^KaTeX parse error:\s*/, "") };
  }
}
