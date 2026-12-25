/**
 * One tag of a string template as a form: what it makes, its settings and
 * its changes, each of which can be edited without touching the code.
 * {@link readTagAt} finds the tag at the cursor; every editing function
 * returns the {@link TagEdit} to make in the text.
 */
import {
  findPiece,
  type StringParam,
  type StringPiece,
} from "@/lib/string-functions";
import {
  type Lexeme,
  quoteText,
  readTag,
  type Span,
  type Template,
  type TokenKind,
  type TemplateTag,
} from "@/lib/string-template";

/** One setting, as written. */
export type TagSetting = Span & {
  code: string;
  /** What the code says; null when it is worked out (`counter`, `x | y`). */
  value: string | null;
};

/** What a tag starts with, or one of the changes after it. */
export type TagPart = {
  kind: "text" | "saved" | "piece" | "repeat";
  /** Its first word as written; the whole code of a `text`. */
  word: string;
  /** Set for `piece`. */
  piece?: StringPiece;
  params: readonly StringParam[];
  /** Takes any number of settings. */
  rest: boolean;
  settings: TagSetting[];
};

/** A tag without errors, taken apart. */
export type TagView = Span & {
  /** The name before `=`, for a tag that saves its result. */
  savedAs?: string;
  /** What makes the text, then the changes in order. */
  parts: TagPart[];
  /** The text this tag repeats, and the tag that ends it. */
  repeats?: { body: Span; close: Span };
  /** The nearest `repeat` around this tag. */
  within?: Span;
};

/** Text to put in place of a stretch, and where the cursor goes. */
export type TagEdit = Span & { text: string; cursor: number };

/* ── Finding ─────────────────────────────────────────────────────── */

/** The tag the cursor is in, or right after. */
export function tagAt(template: Template, { start, end }: Span) {
  return template.tags.find(
    (tag) => start >= tag.start && end > tag.start && end <= tag.end,
  );
}

type Repeat = { open: TemplateTag; close: TemplateTag };

/** Every `repeat` with its `end`, inner ones first. */
function repeatPairs(template: Template) {
  const pairs: Repeat[] = [];
  const waiting: TemplateTag[] = [];
  for (const tag of template.tags) {
    if (tag.kind === "repeat") waiting.push(tag);
    const open = tag.kind === "end" ? waiting.pop() : undefined;
    if (open) pairs.push({ open, close: tag });
  }
  return pairs;
}

const around = (pairs: Repeat[], { start, end }: Span) =>
  pairs.find(({ open, close }) => open.end <= start && end <= close.start);

/**
 * The tag to edit for a selection: the one at the cursor, or the `repeat`
 * whose text or `end` the cursor is in. Null where there is none, and for a
 * tag with an error.
 */
export function readTagAt(
  text: string,
  template: Template,
  selection: Span,
): TagView | null {
  const pairs = repeatPairs(template);
  const here = tagAt(template, selection);
  const tag =
    here?.kind === "end"
      ? pairs.find(({ close }) => close === here)?.open
      : (here ?? around(pairs, selection)?.open);
  if (!tag || tag.kind === "broken" || tag.kind === "end") return null;

  const lexemes = readTag(text, tag.start).lexemes;
  const named = tag.kind === "set";
  const parts = split(named ? lexemes.slice(2) : lexemes, "|").map(
    (words, i) => {
      const { start } = words[0];
      const token = template.tokens.find((token) => token.start === start);
      return readPart(text, words, i === 0, token?.kind);
    },
  );
  const pair = pairs.find(({ open }) => open === tag);
  const outer = around(pairs, tag)?.open;
  return {
    start: tag.start,
    end: tag.end,
    savedAs: named ? lexemes[0].value : undefined,
    parts,
    repeats: pair && {
      body: { start: tag.end, end: pair.close.start },
      close: { start: pair.close.start, end: pair.close.end },
    },
    within: outer && { start: outer.start, end: outer.end },
  };
}

/** Cuts words at every `sign` that is not inside parentheses. */
function split(lexemes: Lexeme[], sign: "|" | ",") {
  const out: Lexeme[][] = [[]];
  let depth = 0;
  for (const lexeme of lexemes) {
    if (lexeme.kind === "sign") {
      if (lexeme.value === "(") depth += 1;
      if (lexeme.value === ")") depth -= 1;
      if (lexeme.value === sign && depth === 0) {
        out.push([]);
        continue;
      }
    }
    out.at(-1)!.push(lexeme);
  }
  return out;
}

const TIMES: StringParam = { name: "times", number: true };
const BETWEEN: StringParam = { name: "between", optional: true };
const TEXT: StringParam = { name: "text" };

function readPart(
  text: string,
  words: Lexeme[],
  leads: boolean,
  token: TokenKind | undefined,
): TagPart {
  const [first] = words;
  const inside = words.slice(2, -1);
  const settings = inside.length
    ? split(inside, ",").map((arg): TagSetting => {
        const { start } = arg[0];
        const { end } = arg.at(-1)!;
        const [only] = arg;
        const plain = arg.length === 1 && only.kind !== "word";
        return {
          start,
          end,
          code: text.slice(start, end),
          value: plain ? only.value : null,
        };
      })
    : [];
  const part = { word: first.value, rest: false, settings };
  if (first.kind !== "word") {
    const code = text.slice(first.start, first.end);
    const { start, end, value } = first;
    return {
      ...part,
      kind: "text",
      word: code,
      params: [TEXT],
      settings: [{ start, end, code, value }],
    };
  }
  if (token === "block") {
    return { ...part, kind: "repeat", params: [TIMES, BETWEEN] };
  }
  // A saved name may be spelled like a piece: the parser knows which it is.
  const piece = token === "saved" ? undefined : findPiece(first.value);
  if (!piece) return { ...part, kind: "saved", params: [] };
  const params = piece.params ?? [];
  const read: TagPart = {
    ...part,
    kind: "piece",
    piece,
    // `upper("text")`: the text comes first, then the change's own settings.
    params: leads && piece.kind === "change" ? [TEXT, ...params] : params,
    rest: piece.rest ?? false,
  };
  if (piece.kind === "make" && piece.alone && settings.length === 1) {
    settings.unshift(...samples(read, 0, piece.alone));
  }
  return read;
}

/** The sample settings of a part from place `from` up to `to`. */
function samples({ piece, params }: TagPart, from: number, to: number) {
  const first = params[0] === TEXT ? 1 : 0;
  return Array.from({ length: Math.max(0, to - from) }, (_, i): TagSetting => {
    const code = piece?.sample?.[from + i - first] ?? '""';
    return { start: 0, end: 0, code, value: code.replace(/^"|"$/g, "") };
  });
}

/* ── Values in a field ───────────────────────────────────────────── */

const NUMBER = /^-?\d+(?:\.\d+)?$/;

/** A setting as one line to type in: a line break shows as `\n`. */
export function showValue(value: string) {
  return quoteText(value).slice(1, -1).replaceAll('\\"', '"');
}

/**
 * What was typed in a field as code; null while it cannot be used. Text is
 * quoted, and `\n` and `\t` keep their meaning.
 */
export function typedCode(typed: string, param: StringParam) {
  if (param.number) {
    const number = typed.trim();
    return NUMBER.test(number) ? number : null;
  }
  const escaped = typed.replace(/\\[nt\\]|["\\]/g, (found) =>
    found.length > 1 ? found : `\\${found}`,
  );
  return `"${escaped}"`;
}

/** Whether a setting may be left empty, which takes it out of the code. */
export function canClear(part: TagPart, index: number) {
  const alone = part.piece?.kind === "make" && part.piece.alone;
  return !part.rest && !alone && part.params[index]?.optional === true;
}

/* ── Editing ─────────────────────────────────────────────────────── */

const writePart = ({ kind, word, settings }: TagPart) =>
  kind === "text"
    ? settings[0].code
    : settings.length
      ? `${word}(${settings.map(({ code }) => code).join(", ")})`
      : word;

/** The tag written out again; the cursor stays in it. */
function write(view: TagView, parts: TagPart[]): TagEdit {
  const { start, end, savedAs } = view;
  const name = savedAs ? `${savedAs} = ` : "";
  return {
    start,
    end,
    text: `{{ ${name}${parts.map(writePart).join(" | ")} }}`,
    cursor: start + 2,
  };
}

const withSettings = (view: TagView, index: number, settings: TagSetting[]) =>
  write(
    view,
    view.parts.map((part, i) => (i === index ? { ...part, settings } : part)),
  );

/**
 * Sets, adds or (with null) takes out one setting. Settings go by position,
 * so any that are missing before it are filled with the piece's samples, and
 * one taken out from the middle becomes its sample.
 */
export function setSetting(
  view: TagView,
  partIndex: number,
  index: number,
  code: string | null,
): TagEdit | null {
  const part = view.parts[partIndex];
  if (!part) return null;
  const settings = [...part.settings];
  if (code === null) {
    if (part.rest || index === settings.length - 1) settings.splice(index, 1);
    else if (index < settings.length) {
      [settings[index]] = samples(part, index, index + 1);
    }
  } else {
    const alone = part.piece?.kind === "make" ? (part.piece.alone ?? -1) : -1;
    const least = Math.max(index, alone + 1);
    settings.push(...samples(part, settings.length, least));
    settings[index] = { start: 0, end: 0, code, value: null };
  }
  return withSettings(view, partIndex, settings);
}

/** Takes out one change; never what the tag starts with. */
export function removeChange(view: TagView, index: number): TagEdit | null {
  if (index < 1 || !view.parts[index]) return null;
  return write(
    view,
    view.parts.filter((_, i) => i !== index),
  );
}

/** Lets a change run one step earlier. */
export function moveChangeUp(view: TagView, index: number): TagEdit | null {
  if (index < 2 || !view.parts[index]) return null;
  const parts = [...view.parts];
  [parts[index - 1], parts[index]] = [parts[index], parts[index - 1]];
  return write(view, parts);
}

const BREAK_FIRST = /^[ \t]*(?:\r\n|\r|\n)/;
const BREAK_LAST = /(?:\r\n|\r|\n)[ \t]*$/;

/**
 * Takes the tag out of the text. A `repeat` goes together with its `end`
 * and leaves the text in between, once; a tag that has a line to itself
 * takes the line with it.
 */
export function removeTag(view: TagView, text: string): TagEdit {
  const { start, end, repeats } = view;
  if (!repeats) {
    const before = /(?:^|[\r\n])[ \t]*$/.exec(text.slice(0, start));
    const after = BREAK_FIRST.exec(text.slice(end));
    if (view.savedAs && before && after) {
      return { start, end: end + after[0].length, text: "", cursor: start };
    }
    return { start, end, text: "", cursor: start };
  }
  let body = text.slice(repeats.body.start, repeats.body.end);
  if (BREAK_FIRST.test(body) && BREAK_LAST.test(body)) {
    body = body.replace(BREAK_FIRST, "").replace(BREAK_LAST, "");
  }
  return { start, end: repeats.close.end, text: body, cursor: start };
}
