import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorView } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";

/** `color` at `percent` strength, so it tints what is under it. */
const tint = (color: string, percent: number) =>
  `color-mix(in srgb, var(${color}) ${percent}%, transparent)`;

/**
 * CodeMirror chrome in the app palette. MDXEditor hardcodes a light theme
 * (`basicLight`, white background), so every colour that theme sets is set
 * again here. Some selectors are longer than they need to be to outrank
 * CodeMirror's own base theme and MDXEditor's stylesheet.
 */
const chrome = EditorView.theme({
  "&": {
    color: "var(--app-text)",
    backgroundColor: "transparent",
    fontSize: "13px",
  },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.6" },
  ".cm-content": { caretColor: "var(--app-accent)", padding: "8px 0" },
  ".cm-line": { padding: "0 16px 0 8px" },
  "& .cm-cursorLayer .cm-cursor, & .cm-dropCursor": {
    borderLeftColor: "var(--app-accent)",
    borderLeftWidth: "2px",
  },
  ".cm-selectionBackground, .cm-content ::selection": {
    backgroundColor: tint("--app-accent", 18),
  },
  "&.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground": {
    backgroundColor: tint("--app-accent", 30),
  },
  "&.cm-focused .cm-scroller .cm-activeLine": {
    backgroundColor: tint("--app-text", 5),
  },
  "& .cm-scroller .cm-gutters": {
    backgroundColor: "transparent",
    border: "none",
    color: tint("--app-dim", 70),
    fontSize: "inherit",
  },
  ".cm-lineNumbers .cm-gutterElement": {
    minWidth: "36px",
    padding: "0 4px 0 12px",
  },
  ".cm-activeLineGutter": { backgroundColor: "transparent" },
  "&.cm-focused .cm-activeLineGutter": { color: "var(--app-bright)" },
  ".cm-foldPlaceholder": {
    backgroundColor: "var(--app-hover)",
    border: "none",
    borderRadius: "4px",
    color: "var(--app-dim)",
    padding: "0 6px",
  },
  ".cm-selectionMatch": { backgroundColor: tint("--app-accent", 14) },
  ".cm-searchMatch": {
    backgroundColor: tint("--app-warn", 25),
    outline: "none",
  },
  ".cm-searchMatch.cm-searchMatch-selected": {
    backgroundColor: tint("--app-warn", 50),
  },
  "&.cm-focused .cm-matchingBracket": {
    backgroundColor: tint("--app-accent", 22),
    outline: "none",
  },
  "&.cm-focused .cm-nonmatchingBracket": {
    backgroundColor: tint("--app-error", 22),
    outline: "none",
  },
  ".cm-panels": {
    backgroundColor: "var(--app-panel)",
    color: "var(--app-text)",
  },
  ".cm-panels.cm-panels-top": { borderBottom: "1px solid var(--app-border)" },
  ".cm-panels.cm-panels-bottom": { borderTop: "1px solid var(--app-border)" },
  ".cm-textfield": {
    backgroundColor: "var(--app-bg)",
    border: "1px solid var(--app-border-mid)",
    borderRadius: "6px",
  },
  ".cm-button": {
    backgroundColor: "var(--app-hover)",
    backgroundImage: "none",
    border: "1px solid var(--app-border-mid)",
    borderRadius: "6px",
  },
  ".cm-tooltip": {
    backgroundColor: "var(--app-panel)",
    border: "1px solid var(--app-border-mid)",
    borderRadius: "8px",
    color: "var(--app-text)",
    overflow: "hidden",
  },
  ".cm-tooltip-autocomplete": {
    "& > ul > li[aria-selected]": {
      backgroundColor: "var(--app-selected)",
      color: "var(--app-bright)",
    },
  },
});

/** Token colours, the same roles as the Monaco theme in `CodeEditor.tsx`. */
const highlight = HighlightStyle.define([
  { tag: [t.name, t.punctuation, t.character], color: "var(--app-bright)" },
  { tag: [t.propertyName, t.attributeName, t.labelName], color: "var(--app-text)" },
  {
    tag: [t.keyword, t.modifier, t.self, t.definitionKeyword, t.tagName],
    color: "var(--app-accent)",
    fontWeight: "600",
  },
  {
    tag: [t.function(t.variableName), t.function(t.propertyName), t.macroName],
    color: "var(--app-accent)",
  },
  {
    tag: [t.typeName, t.className, t.namespace, t.number, t.bool, t.atom, t.null, t.color],
    color: "var(--app-warn)",
  },
  { tag: [t.string, t.special(t.string), t.inserted], color: "var(--app-success)" },
  {
    tag: [t.operator, t.operatorKeyword, t.escape, t.regexp, t.deleted],
    color: "var(--app-error)",
  },
  {
    tag: [t.comment, t.meta, t.annotation, t.processingInstruction, t.contentSeparator],
    color: "var(--app-dim)",
  },
  { tag: t.comment, color: "var(--app-dim)", fontStyle: "italic" },
  { tag: t.quote, color: "var(--app-dim)" },
  { tag: t.heading, color: "var(--app-bright)", fontWeight: "700" },
  { tag: t.strong, color: "var(--app-bright)", fontWeight: "700" },
  { tag: t.emphasis, color: "var(--app-bright)", fontStyle: "italic" },
  { tag: t.strikethrough, textDecoration: "line-through" },
  { tag: [t.link, t.url], color: "var(--app-accent)" },
  { tag: t.changed, color: "var(--app-warn)" },
  { tag: t.invalid, color: "var(--app-error)" },
]);

/**
 * Makes every CodeMirror inside MDXEditor (code blocks, Markdown source and
 * the diff view) follow the active app theme, light or dark. Colours are
 * `--app-*` variables, so a theme change repaints without a rebuild.
 *
 * One shared array: MDXEditor rebuilds its editors when the list changes.
 */
export const CODE_MIRROR_THEME = [chrome, syntaxHighlighting(highlight)];

/**
 * The token colours on their own, for code drawn without an editor (chat
 * replies). Its stylesheet is mounted by whoever uses it outside CodeMirror.
 */
export const CODE_HIGHLIGHT = highlight;
