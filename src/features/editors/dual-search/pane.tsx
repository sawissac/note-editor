import * as React from "react";

import {
  addSource,
  claimedRoots,
  registerPane,
  type SearchPane,
  type SearchSource,
} from "@/features/editors/dual-search/core";
import { createDomSource } from "@/features/editors/dual-search/dom-source";

const PaneSearchContext = React.createContext<SearchPane | null>(null);

/**
 * Makes one editor pane searchable by the dual search bar. Every pane gets
 * the generic DOM source over `rootRef`; editors inside it add their own
 * sources with {@link useSearchSource}.
 *
 * @param props.paneKey - Unique while the pane is on screen (its file id).
 * @param props.label - Shown in the bar's per-pane counts (the file name).
 * @param props.rootRef - The pane body: what is searched (not its toolbar).
 */
export function SearchablePane({
  paneKey,
  label,
  rootRef,
  children,
}: {
  paneKey: string;
  label: string;
  rootRef: React.RefObject<HTMLElement | null>;
  children: React.ReactNode;
}) {
  const pane = React.useMemo<SearchPane>(
    () => ({
      key: paneKey,
      label,
      root: () => rootRef.current,
      sources: new Set(),
    }),
    [paneKey, label, rootRef],
  );
  React.useEffect(() => {
    const unregister = registerPane(pane);
    const dom: SearchSource = createDomSource(
      () => rootRef.current,
      () => claimedRoots(pane, dom),
    );
    const remove = addSource(pane, dom);
    return () => {
      remove();
      unregister();
    };
  }, [pane, rootRef]);
  return (
    <PaneSearchContext.Provider value={pane}>
      {children}
    </PaneSearchContext.Provider>
  );
}

/**
 * Adds `source` to the enclosing pane while mounted. Pass null until the
 * editor behind it exists. Outside a pane (a dialog's editor), a no-op.
 */
export function useSearchSource(source: SearchSource | null) {
  const pane = React.useContext(PaneSearchContext);
  React.useEffect(() => {
    if (!pane || !source) return;
    return addSource(pane, source);
  }, [pane, source]);
}
