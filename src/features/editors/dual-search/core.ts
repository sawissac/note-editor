/**
 * Dual search — find and replace across every editor pane on screen (one
 * pane, or both halves of a split) from one bar (`DualSearchBar`).
 *
 * Each pane registers itself here with its DOM root. A pane is searched by
 * one or more **sources**:
 *
 * - a generic DOM source every pane gets for free (`dom-source.ts`): finds
 *   text in whatever the pane renders — tables, cards, chat bubbles, form
 *   fields — and replaces inside editable fields (inputs, textareas);
 * - editor sources that know their model better than the DOM does and so
 *   can replace anywhere in it: Markdown (Lexical, `lexical-source.tsx`)
 *   and code / text (Monaco, `monaco-source.ts`). Monaco renders only the
 *   lines in view, so its source searches the whole model instead.
 *
 * An editor source **claims** its DOM subtree: the generic source skips it,
 * so a match is never counted twice.
 *
 * Painting: DOM-backed sources share one CSS Custom Highlight layer
 * (`::highlight(dual-search)`), which colours ranges without touching the
 * DOM — editors never see a mutation. Monaco paints with its own
 * decorations.
 */

/** What the user typed, plus the bar's three toggles. */
export type FindQuery = {
  text: string;
  matchCase: boolean;
  wholeWord: boolean;
  regex: boolean;
};

/** Matches a source found: how many, and how many it can rewrite. */
export type FindCount = { total: number; replaceable: number };

export type SearchSource = {
  /** The DOM subtree this source covers (claimed from the DOM source). */
  root: () => Element | null;
  /** Searches with `pattern` (global flag set), or clears on null. */
  find: (pattern: RegExp | null) => FindCount;
  /**
   * Paints the last result, `current` (an index into it) as the current
   * match; scrolls it into view when `reveal`.
   */
  paint: (current: number | null, reveal: boolean) => void;
  /** Whether match `index` of the last result can be rewritten. */
  canReplace: (index: number) => boolean;
  /** Rewrites match `index`; `replacement` may use `$1` in regex mode. */
  replace: (index: number, replacement: string) => boolean;
  /** Rewrites every replaceable match; returns how many. */
  replaceAll: (replacement: string) => number;
  /** Text selected in this source, to seed the find field. */
  selectedText?: () => string;
  /** Calls back when the content changes (so results can refresh). */
  subscribe: (onChange: () => void) => () => void;
};

/** A searchable pane: its sources in on-screen order. */
export type SearchPane = {
  key: string;
  label: string;
  root: () => Element | null;
  sources: Set<SearchSource>;
};

// ── Pattern ────────────────────────────────────────────────────────────

/**
 * The query as a global RegExp, or an error message for a bad regex.
 * Null for an empty query.
 */
export function buildPattern(
  query: FindQuery,
): RegExp | { error: string } | null {
  if (!query.text) return null;
  let source = query.regex
    ? query.text
    : query.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // Whole word: no letter, digit or underscore on either side, in any
  // script (`\p{…}` needs the `u` flag, so only this mode sets it).
  if (query.wholeWord) {
    source = `(?<![\\p{L}\\p{N}_])(?:${source})(?![\\p{L}\\p{N}_])`;
  }
  const flags = `gm${query.matchCase ? "" : "i"}${query.wholeWord ? "u" : ""}`;
  try {
    return new RegExp(source, flags);
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

/** Every non-empty match of `pattern` in `text`, as [start, end) pairs. */
export function matchSpans(text: string, pattern: RegExp) {
  const spans: [number, number][] = [];
  pattern.lastIndex = 0;
  for (const match of text.matchAll(pattern)) {
    if (!match[0]) continue;
    spans.push([match.index, match.index + match[0].length]);
  }
  return spans;
}

/**
 * The text that replaces `matched`: literal, or with `$1` / `$<name>`
 * expanded in regex mode (the pattern's own groups).
 */
export function expandReplacement(
  matched: string,
  pattern: RegExp,
  replacement: string,
) {
  const once = new RegExp(pattern.source, pattern.flags.replace("g", ""));
  return matched.replace(once, replacement);
}

/** A literal replacement must not expand `$&`: escape its dollars. */
export function replacementFor(query: FindQuery, replacement: string) {
  return query.regex ? replacement : replacement.replace(/\$/g, "$$$$");
}

// ── Highlight layer ────────────────────────────────────────────────────

const HIGHLIGHT = "dual-search";
const HIGHLIGHT_CURRENT = "dual-search-current";

const painted = new Map<object, { ranges: Range[]; current: Range | null }>();

function supportsHighlights() {
  return typeof CSS !== "undefined" && "highlights" in CSS;
}

/** Sets one owner's painted ranges and repaints the shared layer. */
export function paintRanges(
  owner: object,
  ranges: Range[],
  current: Range | null,
) {
  if (ranges.length || current) painted.set(owner, { ranges, current });
  else painted.delete(owner);
  if (!supportsHighlights()) return;
  const all: Range[] = [];
  const currents: Range[] = [];
  for (const entry of painted.values()) {
    for (const range of entry.ranges) {
      if (range !== entry.current) all.push(range);
    }
    if (entry.current) currents.push(entry.current);
  }
  CSS.highlights.set(HIGHLIGHT, new Highlight(...all));
  CSS.highlights.set(HIGHLIGHT_CURRENT, new Highlight(...currents));
}

// ── Scrolling ──────────────────────────────────────────────────────────

/**
 * Scrolls the nearest scrollable ancestors so `rect` sits in view, without
 * `scrollIntoView` — that also scrolls clipped (overflow: hidden) boxes and
 * would shift the app shell itself.
 */
export function revealRect(from: Element, rect: DOMRect, stopAt?: Element) {
  let el: Element | null = from.parentElement;
  let target = rect;
  while (el && el !== stopAt?.parentElement) {
    const style = getComputedStyle(el);
    const scrollsY = /(auto|scroll)/.test(style.overflowY);
    const scrollsX = /(auto|scroll)/.test(style.overflowX);
    if (
      (scrollsY && el.scrollHeight > el.clientHeight) ||
      (scrollsX && el.scrollWidth > el.clientWidth)
    ) {
      const box = el.getBoundingClientRect();
      let dy = 0;
      let dx = 0;
      if (scrollsY && (target.top < box.top || target.bottom > box.bottom)) {
        dy = target.top - box.top - (box.height - target.height) / 2;
      }
      if (scrollsX && (target.left < box.left || target.right > box.right)) {
        dx = target.left - box.left - (box.width - target.width) / 2;
      }
      if (dx || dy) {
        el.scrollBy({ top: dy, left: dx, behavior: smoothScroll() });
        target = new DOMRect(
          target.x - dx,
          target.y - dy,
          target.width,
          target.height,
        );
      }
    }
    el = el.parentElement;
  }
}

function smoothScroll(): ScrollBehavior {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
}

// ── Registry ───────────────────────────────────────────────────────────

const panes = new Map<string, SearchPane>();
const listeners = new Set<() => void>();

function changed() {
  for (const listener of listeners) listener();
}

/** Tells `listener` when a pane or source comes or goes. */
export function subscribeRegistry(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function registerPane(pane: SearchPane) {
  panes.set(pane.key, pane);
  changed();
  return () => {
    if (panes.get(pane.key) === pane) panes.delete(pane.key);
    changed();
  };
}

export function addSource(pane: SearchPane, source: SearchSource) {
  pane.sources.add(source);
  changed();
  return () => {
    pane.sources.delete(source);
    changed();
  };
}

function byDomOrder(a: Element | null, b: Element | null) {
  if (!a || !b || a === b) return 0;
  return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING
    ? -1
    : 1;
}

/** Panes on screen, in reading order; folding-away (inert) ones left out. */
export function livePanes() {
  return [...panes.values()]
    .filter((pane) => {
      const root = pane.root();
      return !!root && root.isConnected && !root.closest("[inert]");
    })
    .sort((a, b) => byDomOrder(a.root(), b.root()));
}

/** A pane's sources, in the order their roots appear. */
export function paneSources(pane: SearchPane) {
  return [...pane.sources].sort((a, b) => byDomOrder(a.root(), b.root()));
}

/** Roots claimed by editor sources: the DOM source stays out of them. */
export function claimedRoots(pane: SearchPane, except: SearchSource) {
  const roots: Element[] = [];
  for (const source of pane.sources) {
    if (source === except) continue;
    const root = source.root();
    if (root) roots.push(root);
  }
  return roots;
}

/** Marks a subtree the DOM source never searches (floating chrome). */
export const SKIP_ATTRIBUTE = "data-dual-search-skip";
