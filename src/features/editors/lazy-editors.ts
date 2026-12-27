import { preloadable } from "@/lib/preloadable";

/**
 * The two big editors other panes are built on, each in its own chunk.
 * `pane-registry.tsx` preloads them for the file types that use them.
 */

// Monaco is large — fetch it only when a text or Mermaid editor mounts.
export const CodeEditor = preloadable(
  () => import("@/features/editors/CodeEditor"),
);

// MDXEditor is the heaviest editor — keep it out of the entry chunk so the
// app shell paints first (LCP); it loads under the pane's Suspense.
export const MarkdownEditor = preloadable(async () => {
  const chunk = await import("@/features/editors/MarkdownEditor");
  return { default: chunk.MarkdownEditor };
});
