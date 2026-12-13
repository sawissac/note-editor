import {
  expandReplacement,
  type FindCount,
  matchSpans,
  paintRanges,
  revealRect,
  type SearchSource,
  SKIP_ATTRIBUTE,
} from "@/features/editors/dual-search/core";

/**
 * The search source every pane gets, whatever its file type: it reads the
 * text the pane renders. Text nodes are found and painted (find only —
 * they belong to whatever component drew them); text fields (inputs,
 * textareas) are found and can be rewritten, the way typing into them
 * would.
 *
 * Text split over inline elements (`Bo<b>b</b>`) is searched as one run,
 * the way the browser's own find reads it; block boundaries and fields
 * break runs.
 *
 * Skips: subtrees claimed by an editor source (except editors nested in
 * them, like a Markdown table cell or code block), `[data-dual-search-skip]`
 * chrome, hidden and `aria-hidden` content.
 */
export function createDomSource(
  getRoot: () => Element | null,
  getClaimed: () => Element[],
): SearchSource {
  let pattern: RegExp | null = null;
  let hits: Hit[] = [];
  let marked: Element | null = null;
  const owner = {};

  const unmark = () => {
    marked?.classList.remove("dual-search-field", "dual-search-field--current");
    marked = null;
  };

  const source: SearchSource = {
    root: getRoot,
    find(next) {
      pattern = next;
      const root = getRoot();
      hits = root && next ? collect(root, next, getClaimed()) : [];
      return count(hits);
    },
    paint(current, reveal) {
      unmark();
      const ranges: Range[] = [];
      for (const hit of hits) if (hit.kind === "text") ranges.push(hit.range);
      const hit = current === null ? undefined : hits[current];
      paintRanges(owner, ranges, hit?.kind === "text" ? hit.range : null);
      if (hit?.kind === "field") {
        hit.el.classList.add("dual-search-field", "dual-search-field--current");
        marked = hit.el;
      }
      if (!hit || !reveal) return;
      const root = getRoot() ?? undefined;
      if (hit.kind === "text") {
        const from = hit.range.startContainer.parentElement;
        if (from) revealRect(from, hit.range.getBoundingClientRect(), root);
      } else {
        revealRect(hit.el, hit.el.getBoundingClientRect(), root);
      }
    },
    canReplace: (index) =>
      hits[index]?.kind === "field" && hits[index].editable,
    replace(index, replacement) {
      const hit = hits[index];
      if (!pattern || hit?.kind !== "field" || !hit.editable) return false;
      const value = hit.el.value;
      const matched = value.slice(hit.start, hit.end);
      setFieldValue(
        hit.el,
        value.slice(0, hit.start) +
          expandReplacement(matched, pattern, replacement) +
          value.slice(hit.end),
      );
      return true;
    },
    replaceAll(replacement) {
      if (!pattern) return 0;
      const byField = new Map<FieldElement, FieldHit[]>();
      for (const hit of hits) {
        if (hit.kind !== "field" || !hit.editable) continue;
        byField.set(hit.el, [...(byField.get(hit.el) ?? []), hit]);
      }
      let done = 0;
      for (const [el, fieldHits] of byField) {
        let value = el.value;
        // Back to front, so earlier offsets stay valid.
        for (const hit of [...fieldHits].reverse()) {
          const matched = value.slice(hit.start, hit.end);
          value =
            value.slice(0, hit.start) +
            expandReplacement(matched, pattern, replacement) +
            value.slice(hit.end);
          done++;
        }
        setFieldValue(el, value);
      }
      return done;
    },
    selectedText() {
      const selection = window.getSelection();
      const root = getRoot();
      if (!selection || !root || selection.isCollapsed) return "";
      return root.contains(selection.anchorNode) ? selection.toString() : "";
    },
    subscribe(onChange) {
      const root = getRoot();
      if (!root) return () => {};
      const outsideClaimed = (node: Node) => {
        const el = node instanceof Element ? node : node.parentElement;
        return !el || !getClaimed().some((claimed) => claimed.contains(el));
      };
      const observer = new MutationObserver((records) => {
        if (records.some((record) => outsideClaimed(record.target))) {
          onChange();
        }
      });
      observer.observe(root, {
        childList: true,
        subtree: true,
        characterData: true,
      });
      // Typing into a field changes its value, not the DOM.
      const onInput = (e: Event) => {
        if (e.target instanceof Node && outsideClaimed(e.target)) onChange();
      };
      root.addEventListener("input", onInput, true);
      return () => {
        observer.disconnect();
        root.removeEventListener("input", onInput, true);
        unmark();
        paintRanges(owner, [], null);
      };
    },
  };
  return source;
}

type FieldElement = HTMLInputElement | HTMLTextAreaElement;
type TextHit = { kind: "text"; range: Range };
type FieldHit = {
  kind: "field";
  el: FieldElement;
  start: number;
  end: number;
  editable: boolean;
};
type Hit = TextHit | FieldHit;

function count(hits: Hit[]): FindCount {
  let replaceable = 0;
  for (const hit of hits)
    if (hit.kind === "field" && hit.editable) replaceable++;
  return { total: hits.length, replaceable };
}

/** Inline elements: text inside them runs on with its neighbours. */
const INLINE = new Set([
  "A",
  "ABBR",
  "B",
  "BDI",
  "BDO",
  "CITE",
  "CODE",
  "DATA",
  "DEL",
  "DFN",
  "EM",
  "I",
  "INS",
  "KBD",
  "LABEL",
  "MARK",
  "Q",
  "S",
  "SAMP",
  "SMALL",
  "SPAN",
  "STRONG",
  "SUB",
  "SUP",
  "TIME",
  "U",
  "VAR",
]);

const SKIP_TAGS = new Set([
  "SCRIPT",
  "STYLE",
  "NOSCRIPT",
  "TEMPLATE",
  "SELECT",
  "OPTION",
]);

/** Input types that hold free text (never passwords). */
const TEXT_INPUTS = new Set(["text", "search", "url", "email", "tel", ""]);

/** Editors that can live inside a claimed one and are searched here. */
const NESTED_EDITOR = '[contenteditable="true"], .cm-content';

function collect(root: Element, pattern: RegExp, claimed: Element[]) {
  const hits: Hit[] = [];
  const visible = new Map<Element, boolean>();
  const isVisible = (el: Element) => {
    let seen = visible.get(el);
    if (seen === undefined) {
      seen = el.checkVisibility?.({ visibilityProperty: true }) ?? true;
      visible.set(el, seen);
    }
    return seen;
  };
  /** In a claimed subtree and not in an editor nested inside it. */
  const isClaimed = (el: Element) => {
    for (const host of claimed) {
      if (!host.contains(el)) continue;
      const nested = el.closest(NESTED_EDITOR);
      return !(nested && nested !== host && host.contains(nested));
    }
    return false;
  };

  let run: { text: string; nodes: { node: Text; start: number }[] } | null =
    null;
  let runBlock: Element | null = null;
  const flush = () => {
    if (run?.text) {
      for (const [start, end] of matchSpans(run.text, pattern)) {
        const a = locate(run.nodes, start, false);
        const b = locate(run.nodes, end, true);
        const range = document.createRange();
        range.setStart(a.node, a.offset);
        range.setEnd(b.node, b.offset);
        hits.push({ kind: "text", range });
      }
    }
    run = null;
    runBlock = null;
  };

  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        if (node instanceof Element) {
          if (
            SKIP_TAGS.has(node.tagName) ||
            node.hasAttribute(SKIP_ATTRIBUTE) ||
            node.getAttribute("aria-hidden") === "true" ||
            !isVisible(node)
          ) {
            return NodeFilter.FILTER_REJECT;
          }
          // A claimed editor with nothing nested to search: skip it whole.
          if (claimed.includes(node) && !node.querySelector(NESTED_EDITOR)) {
            return NodeFilter.FILTER_REJECT;
          }
          if (isField(node)) {
            flush();
            if (!isClaimed(node)) addField(node, pattern, hits);
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_SKIP;
        }
        const parent = node.parentElement;
        if (!node.nodeValue || !parent || isClaimed(parent)) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    },
  );

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node as Text;
    const block = blockOf(text.parentElement!);
    if (block !== runBlock) flush();
    run ??= { text: "", nodes: [] };
    runBlock = block;
    run.nodes.push({ node: text, start: run.text.length });
    run.text += text.nodeValue;
  }
  flush();
  return hits;
}

function blockOf(el: Element) {
  let block: Element = el;
  while (INLINE.has(block.tagName) && block.parentElement) {
    block = block.parentElement;
  }
  return block;
}

/** The text node and offset at `offset` of a run; `end` leans left. */
function locate(
  nodes: { node: Text; start: number }[],
  offset: number,
  end: boolean,
) {
  for (const { node, start } of nodes) {
    const length = node.nodeValue?.length ?? 0;
    const inside = end
      ? offset > start && offset <= start + length
      : offset >= start && offset < start + length;
    if (inside) return { node, offset: offset - start };
  }
  const last = nodes[nodes.length - 1];
  return { node: last.node, offset: last.node.nodeValue?.length ?? 0 };
}

function isField(el: Element): el is FieldElement {
  if (el instanceof HTMLTextAreaElement) return true;
  return (
    el instanceof HTMLInputElement &&
    TEXT_INPUTS.has(el.getAttribute("type")?.toLowerCase() ?? "")
  );
}

function addField(el: FieldElement, pattern: RegExp, hits: Hit[]) {
  if (!el.value) return;
  const editable = !el.readOnly && !el.disabled;
  for (const [start, end] of matchSpans(el.value, pattern)) {
    hits.push({ kind: "field", el, start, end, editable });
  }
}

/**
 * Sets a field's value so the framework that owns it notices: through the
 * native setter (React tracks the property), then the events typing fires.
 */
function setFieldValue(el: FieldElement, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")?.set?.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
  el.dispatchEvent(new Event("change", { bubbles: true }));
}
