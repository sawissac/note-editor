import type { EditorCompletion } from "@/features/editors/CodeEditor";
import {
  CHANGERS,
  changerExample,
  changerSample,
  MAKERS,
  pieceCode,
  type StringPiece,
} from "@/lib/string-functions";
import { tagAt } from "@/lib/string-tag";
import { quoteText, type Span, type Template } from "@/lib/string-template";

/**
 * Editor help for string templates: what autocomplete offers at the cursor,
 * and where a piece picked in the guide goes in the text.
 */

/** Escapes text for Monaco snippet syntax. */
const plain = (text: string) => text.replace(/[\\$}]/g, "\\$&");

/** A piece as a snippet: every sample setting is a tab stop. */
function callSnippet(piece: StringPiece) {
  if (!piece.sample?.length) return piece.name;
  const args = piece.sample.map((arg, i) => {
    const text = /^"(.*)"$/.exec(arg)?.[1];
    return text === undefined
      ? `\${${i + 1}:${plain(arg)}}`
      : `"\${${i + 1}:${plain(text)}}"`;
  });
  return `${piece.name}(${args.join(", ")})`;
}

const tagSnippet = (body: string) => `{{ ${body} \\}\\}`;

/* ── Autocomplete ────────────────────────────────────────────────── */

function pieceItem(piece: StringPiece, lead = ""): EditorCompletion {
  const example =
    piece.kind === "make"
      ? piece.example
      : `${changerSample(piece)} → ${changerExample(piece)}`;
  return {
    label: `${lead}${piece.name}`,
    detail: piece.label,
    documentation: [
      piece.summary,
      `\`\`\`text\n${lead}${pieceCode(piece)}\n\`\`\``,
      `\`\`\`text\n${example}\n\`\`\``,
    ].join("\n\n"),
    insertText: `${plain(lead)}${callSnippet(piece)}`,
    icon: "function",
  };
}

const BLOCKS: EditorCompletion[] = [
  {
    label: "repeat",
    detail: "Repeat what follows",
    documentation: "Writes everything up to `{{ end }}` this many times.",
    insertText: "repeat(${1:3})",
    icon: "keyword",
  },
  {
    label: "end",
    detail: "End of a repeat",
    documentation: "Closes the `repeat` above.",
    insertText: "end",
    icon: "keyword",
  },
];

let makerItems: EditorCompletion[] | undefined;
let changerItems: EditorCompletion[] | undefined;
let pipedItems: EditorCompletion[] | undefined;

/**
 * Suggestions for the end of `line` (the text before the cursor): pieces and
 * saved names where a value goes, changes after a `|`, and changes with
 * their `|` right after a finished value. Null outside `{{ … }}`.
 */
export function completeTemplate(line: string, saved: readonly string[]) {
  const open = line.lastIndexOf("{{");
  if (open === -1) return null;
  // Quoted text emptied, so signs inside it do not count.
  const body = line
    .slice(open + 2)
    .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
  if (body.includes("}}") || /["']/.test(body.replaceAll('""', ""))) {
    return null;
  }
  const typed = /[\p{L}_][\p{L}\p{N}_-]*$/u.exec(body)?.[0] ?? "";
  const before = body.slice(0, body.length - typed.length).trimEnd();
  const last = before.at(-1);
  if (last === "|") {
    changerItems ??= CHANGERS.map((piece) => pieceItem(piece));
    return { replace: typed.length, items: changerItems };
  }
  if (!last || last === "(" || last === "," || last === "=") {
    makerItems ??= MAKERS.map((piece) => pieceItem(piece));
    const names = saved.map((name): EditorCompletion => ({
      label: name,
      detail: "Saved above",
      insertText: plain(name),
      icon: "variable",
    }));
    return {
      replace: typed.length,
      items: [...names, ...makerItems, ...(last ? [] : BLOCKS)],
    };
  }
  if (!typed && /\s$/.test(body)) {
    pipedItems ??= CHANGERS.map((piece) => pieceItem(piece, "| "));
    return { replace: 0, items: pipedItems };
  }
  return null;
}

/* ── Picking from the guide ──────────────────────────────────────── */

/** What a click in the guide puts in. */
export type GuidePick =
  | { kind: "piece"; piece: StringPiece }
  /** Ready-made code. */
  | { kind: "code"; code: string }
  /** A `repeat` around the text at the cursor. */
  | { kind: "repeat" };

const clip = (text: string) => {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > 32 ? `${line.slice(0, 32)}…` : line;
};

/**
 * What a click on a piece or on a change will do at this selection, in a
 * sentence. Says in words what {@link placePick} does.
 */
export function pickTarget(
  text: string,
  template: Template,
  selection: Span,
  kind: StringPiece["kind"],
) {
  const tag = tagAt(template, selection);
  const chosen = clip(text.slice(selection.start, selection.end));
  const tagText = tag && clip(text.slice(tag.start, tag.end));
  if (kind === "make") {
    if (tag?.empty) return "Click one to fill the empty braces.";
    if (tag && selection.end < tag.end) {
      return `Click one to put it after ${tagText}.`;
    }
    return chosen
      ? `Click one to put it in place of “${chosen}”.`
      : "Click one to put it at your cursor.";
  }
  if (tag && (tag.kind === "value" || tag.kind === "set")) {
    return `Click one to add it to ${tagText}.`;
  }
  return selectsPlainText(text, template, selection)
    ? `Click one to change “${chosen}”.`
    : "First select some text, or click a piece in your text. Then pick a change.";
}

/**
 * What the panel says while the cursor is at no working piece; null in a
 * text that has none yet, where the first steps are shown instead.
 */
export function restingNote(text: string, template: Template, at: Span) {
  if (tagAt(template, at)?.empty) {
    return "Pick what goes between these braces, under Insert.";
  }
  if (tagAt(template, at)?.kind === "broken") {
    return "This piece has a problem. Its message is shown above.";
  }
  if (selectsPlainText(text, template, at)) {
    return `“${clip(text.slice(at.start, at.end))}” is selected.`;
  }
  return template.tags.length
    ? "Click a piece in your text to change its settings here."
    : null;
}

/** Some text is selected, and no tag is part of it. */
export function selectsPlainText(text: string, template: Template, at: Span) {
  return (
    text.slice(at.start, at.end).trim() !== "" &&
    !template.tags.some((t) => t.start < at.end && t.end > at.start)
  );
}

/**
 * Where a pick goes, and the snippet to put there.
 *
 * - A change joins the tag at the cursor (`{{ name }}` → `{{ name | upper }}`),
 *   or wraps the selected text, or starts a tag with sample text.
 * - A piece fills an empty tag, or goes after the tag at the cursor, or takes
 *   the place of the selection.
 * - A repeat goes around the tag at the cursor or the selection, or starts
 *   with sample text.
 * - Code goes in as it is; into a blank file it replaces everything.
 */
export function placePick(
  text: string,
  template: Template,
  selection: Span,
  pick: GuidePick,
): Span & { snippet: string } {
  if (pick.kind === "code") {
    const blank = !text.trim();
    return {
      start: blank ? 0 : selection.start,
      end: blank ? text.length : selection.end,
      snippet: plain(pick.code),
    };
  }
  const tag = tagAt(template, selection);
  if (pick.kind === "repeat") {
    // Around whole tags only; a block's own tag cannot be repeated by itself.
    const touched = template.tags.filter(
      (t) => t.start < selection.end && t.end > selection.start,
    );
    const alone = tag && tag.kind !== "value" ? tag.end : undefined;
    const start =
      alone ??
      Math.min(selection.start, (tag ?? touched[0])?.start ?? Infinity);
    const end =
      alone ?? Math.max(selection.end, (tag ?? touched.at(-1))?.end ?? 0);
    const body = plain(text.slice(start, end)) || "${2:text}";
    return {
      start,
      end,
      snippet: `${tagSnippet('repeat(${1:3}, "\\\\n")')}${body}${tagSnippet("end")}`,
    };
  }
  const { piece } = pick;
  const call = callSnippet(piece);
  if (piece.kind === "change") {
    if (tag && (tag.kind === "value" || tag.kind === "set")) {
      return { start: tag.bodyEnd, end: tag.bodyEnd, snippet: ` | ${call}` };
    }
    // Selected text that touches a tag cannot be quoted: go after that tag.
    const touched = template.tags.findLast(
      (t) => t.start < selection.end && t.end > selection.start,
    );
    const chosen = touched ? "" : text.slice(selection.start, selection.end);
    if (chosen) {
      return {
        start: selection.start,
        end: selection.end,
        snippet: tagSnippet(`${plain(quoteText(chosen))} | ${call}`),
      };
    }
    // Shifted by one, so the sample text is the first stop.
    const later = call.replace(/\$\{(\d+):/g, (_, n) => `\${${Number(n) + 1}:`);
    const after = Math.max(selection.end, touched?.end ?? 0);
    return {
      start: tag?.empty ? tag.start : after,
      end: tag?.empty ? tag.end : after,
      snippet: tagSnippet(`"\${1:text}" | ${later}`),
    };
  }
  if (tag?.empty) {
    return { start: tag.start, end: tag.end, snippet: tagSnippet(call) };
  }
  const inside = tag !== undefined && selection.end < tag.end;
  return {
    start: inside ? tag.end : selection.start,
    end: inside ? tag.end : selection.end,
    snippet: tagSnippet(call),
  };
}
