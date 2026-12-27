import * as React from "react";

/** Vite's error for a chunk whose stylesheet did not download. */
const CSS_ERROR = /Unable to preload CSS/i;

/**
 * `React.lazy` whose chunk can be fetched ahead of time with `.preload()`.
 *
 * Once it is there, the component renders right away. A plain lazy component
 * still suspends on its first render even when its chunk is cached, so its
 * loading placeholder would mount for a moment.
 *
 * @example
 * ```tsx
 * const PdfPane = preloadable(() => import("./PdfPane"));
 * void PdfPane.preload(); // on hover
 * <PdfPane />             // no placeholder
 * ```
 */
export function preloadable<P extends object>(
  load: () => Promise<{ default: React.ComponentType<P> }>,
) {
  let ready: React.ComponentType<P> | undefined;
  let cssError: unknown;
  const fetchChunk = async () => {
    // Vite asks for a stylesheet only once: importing again after it failed
    // would succeed without it and show the editor unstyled. Failing again
    // gets the user the "Reload app" screen instead.
    if (cssError) throw cssError;
    try {
      const chunk = await load();
      ready = chunk.default;
      return chunk;
    } catch (error) {
      if (error instanceof Error && CSS_ERROR.test(error.message)) {
        cssError = error;
      }
      throw error;
    }
  };
  const Lazy = React.lazy(fetchChunk) as unknown as React.ComponentType<P>;

  function Preloadable(props: P) {
    // Picked once per mount: swapping it later would remount the editor.
    const [Component] = React.useState(() => ready ?? Lazy);
    return <Component {...props} />;
  }
  /** Fetches the chunk; a failure is left for the real render to report. */
  Preloadable.preload = () =>
    fetchChunk().then(
      () => undefined,
      () => undefined,
    );
  return Preloadable;
}
