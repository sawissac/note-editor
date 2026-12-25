/**
 * The string-builder language of `.txt` templates: plain text with pieces
 * between double braces.
 *
 * ```
 * Dear {{ name | upper }},                 a piece, then changes after |
 * your code is {{ pattern("??-###") }}.    settings in ( ), text in quotes
 * {{ who = firstName }}                    keep a result under a name…
 * {{ who }} / {{ who | lower }}            …and use it again
 * {{ repeat(3) }}
 * - {{ counter }}. {{ city }}              lines in between, three times
 * {{ end }}
 * ```
 *
 * {@link parseTemplate} reads the text as it is typed: it never throws, it
 * reports what is wrong and where. {@link buildTemplate} makes the result.
 * A tag stays on one line; `repeat`, `end` and `x = …` lines leave no blank
 * line behind. For literal braces write `{{ "{{" }}`.
 */
import type { Faker } from "@faker-js/faker";

import {
  Args,
  type Changer,
  closestPiece,
  findPiece,
  type Maker,
  MAX_COUNT,
  MAX_OUTPUT,
  normalizeName,
  pieceCode,
  spellPiece,
  type StringPiece,
  toNumber,
} from "@/lib/string-functions";

/** A stretch of the template, in character offsets (`end` exclusive). */
export type Span = { start: number; end: number };

export type TemplateError = Span & { message: string };

/** What a stretch of a tag is, for colouring. */
export type TokenKind =
  "brace" | "sign" | "make" | "change" | "block" | "saved" | "text" | "number";

export type TemplateToken = Span & { kind: TokenKind };

export type TemplateTag = Span & {
  /** `broken`: it has an error. */
  kind: "value" | "set" | "repeat" | "end" | "broken";
  /** Nothing between the braces. */
  empty: boolean;
  /** Where its last word ends — a further `| change` goes here. */
  bodyEnd: number;
};

type Expr = Span &
  (
    | { kind: "text"; value: string }
    | { kind: "saved"; name: string }
    | { kind: "make"; piece: Maker; args: Expr[] }
    | { kind: "change"; piece: Changer; input: Expr; args: Expr[] }
  );

type Node =
  | { kind: "plain"; text: string }
  | (Span & { kind: "value"; expr: Expr })
  | (Span & { kind: "set"; name: string; expr: Expr })
  | (Span & { kind: "repeat"; count: Expr; between?: Expr; body: Node[] });

export type Template = {
  nodes: Node[];
  tags: TemplateTag[];
  tokens: TemplateToken[];
  errors: TemplateError[];
  /** Names given with `x = …`, as first written. */
  saved: string[];
  /** Uses at least one piece that needs Faker. */
  mock: boolean;
};

/* ── Reading ─────────────────────────────────────────────────────── */

type Sign = "|" | "(" | ")" | "," | "=";

export type Lexeme = Span &
  (
    | { kind: "word"; value: string }
    | { kind: "number"; value: string }
    | { kind: "text"; value: string }
    | { kind: "sign"; value: Sign }
  );

class TemplateFault extends Error {
  constructor(
    message: string,
    readonly at: Span,
  ) {
    super(message);
  }
}

const NUMBER = /-?\d+(?:\.\d+)?/y;
const NAME = /[\p{L}_][\p{L}\p{N}_-]*/uy;
/** Straight quotes, and the curly pairs other apps paste. */
const QUOTES: Record<string, string> = {
  '"': '"',
  "'": "'",
  "“": "”",
  "‘": "’",
};
const ESCAPES: Record<string, string> = { n: "\n", t: "\t" };

const isLineEnd = (char: string | undefined) =>
  char === undefined || char === "\n" || char === "\r";

function matchAt(pattern: RegExp, text: string, at: number) {
  pattern.lastIndex = at;
  return pattern.exec(text)?.[0];
}

/**
 * The words of the tag opening at `open`, up to its `}}`. A fault ends the
 * reading of this tag only: `end` is then still where the tag stops, so the
 * rest of the text is read as usual.
 */
export function readTag(text: string, open: number) {
  const lexemes: Lexeme[] = [];
  let fault: TemplateFault | null = null;
  let i = open + 2;
  while (true) {
    const char = text[i];
    if (isLineEnd(char)) {
      fault ??= new TemplateFault("Close this piece with }}.", {
        start: open,
        end: i,
      });
      return { lexemes, fault, end: i, closed: false };
    }
    if (char === "}" && text[i + 1] === "}") {
      return { lexemes, fault, end: i + 2, closed: true };
    }
    if (char === " " || char === "\t") {
      i += 1;
      continue;
    }
    const start = i;
    const close = QUOTES[char];
    if (close) {
      let value = "";
      i += 1;
      while (!isLineEnd(text[i]) && text[i] !== close) {
        if (text[i] === "\\" && !isLineEnd(text[i + 1])) {
          const next = text[i + 1];
          value +=
            ESCAPES[next] ??
            (next === "\\" || next === close ? next : `\\${next}`);
          i += 2;
        } else {
          value += text[i];
          i += 1;
        }
      }
      if (isLineEnd(text[i])) {
        fault ??= new TemplateFault(`This text needs a closing ${close}.`, {
          start,
          end: i,
        });
        return { lexemes, fault, end: i, closed: false };
      }
      i += 1;
      lexemes.push({ kind: "text", value, start, end: i });
      continue;
    }
    const number = matchAt(NUMBER, text, i);
    const word = number ? undefined : matchAt(NAME, text, i);
    const found = number ?? word;
    if (found) {
      i += found.length;
      lexemes.push({
        kind: number ? "number" : "word",
        value: found,
        start,
        end: i,
      });
      continue;
    }
    i += String.fromCodePoint(text.codePointAt(i)!).length;
    if (
      char === "|" ||
      char === "(" ||
      char === ")" ||
      char === "," ||
      char === "="
    ) {
      lexemes.push({ kind: "sign", value: char, start, end: i });
      continue;
    }
    fault ??= new TemplateFault(
      `"${text.slice(start, i)}" does not belong here. Put plain text in quotes.`,
      { start, end: i },
    );
  }
}

const REPEAT = "repeat";
const END = "end";

/** Turns one tag's words into an expression or a block marker. */
class TagParser {
  private at = 0;
  readonly tokens: TemplateToken[] = [];
  mock = false;

  constructor(
    private readonly lexemes: Lexeme[],
    private readonly tag: Span,
    /** Normalized names given by earlier tags. */
    private readonly saved: ReadonlySet<string>,
  ) {}

  parse():
    | { kind: "value"; expr: Expr }
    | { kind: "set"; name: string; expr: Expr }
    | { kind: "repeat"; count: Expr; between?: Expr }
    | { kind: "end" } {
    const first = this.peek();
    if (!first) {
      throw new TemplateFault(
        "This piece is empty. Put something between the braces, like name.",
        this.tag,
      );
    }
    if (first.kind === "word") {
      const name = normalizeName(first.value);
      const next = this.lexemes[1];
      if (next?.kind === "sign" && next.value === "=") {
        if (name === REPEAT || name === END) {
          throw new TemplateFault(
            `"${first.value}" already has a meaning. Pick another name.`,
            first,
          );
        }
        this.at = 2;
        this.color(first, "saved");
        this.color(next, "sign");
        const expr = this.pipeline();
        this.finish();
        return { kind: "set", name: first.value, expr };
      }
      if (name === END && !next) {
        this.color(first, "block");
        return { kind: "end" };
      }
      if (name === REPEAT) {
        this.at = 1;
        this.color(first, "block");
        const args = this.args();
        if (args.length < 1 || args.length > 2) {
          throw new TemplateFault(
            "Say how many times, like repeat(3). A text after it goes in between.",
            first,
          );
        }
        checkNumber(args[0]);
        this.finish();
        return { kind: "repeat", count: args[0], between: args[1] };
      }
    }
    const expr = this.pipeline();
    this.finish();
    return { kind: "value", expr };
  }

  private peek() {
    return this.lexemes[this.at] as Lexeme | undefined;
  }

  private take(sign: Sign) {
    const next = this.peek();
    if (next?.kind !== "sign" || next.value !== sign) return false;
    this.color(next, "sign");
    this.at += 1;
    return true;
  }

  private color({ start, end }: Span, kind: TokenKind) {
    this.tokens.push({ start, end, kind });
  }

  /** The spot after the last word read, for "something is missing here". */
  private here(): Span {
    const last = this.lexemes[Math.min(this.at, this.lexemes.length) - 1];
    return last ?? this.tag;
  }

  private finish() {
    const extra = this.peek();
    if (!extra) return;
    if (extra.kind === "sign") {
      throw new TemplateFault(`This ${extra.value} is not needed here.`, extra);
    }
    const before = this.lexemes[this.at - 1];
    if (extra.kind === "word" && findPiece(extra.value)?.kind === "change") {
      throw new TemplateFault(
        `Put a | before ${extra.value}: that is how a change is added.`,
        extra,
      );
    }
    const piece = before?.kind === "word" ? findPiece(before.value) : undefined;
    if (piece?.params) {
      throw new TemplateFault(
        `Settings go in parentheses: ${pieceCode(piece)}.`,
        extra,
      );
    }
    throw new TemplateFault(
      "Join pieces by writing them side by side, each in its own braces.",
      { start: before?.start ?? extra.start, end: extra.end },
    );
  }

  private pipeline(): Expr {
    let expr = this.value();
    while (this.take("|")) {
      const word = this.peek();
      if (word?.kind !== "word") {
        throw new TemplateFault(
          "Write a change after the |, like upper.",
          word ?? this.here(),
        );
      }
      this.at += 1;
      const piece = findPiece(word.value);
      if (piece?.kind === "make") {
        this.color(word, "make");
        throw new TemplateFault(
          `${piece.name} makes new text, so it comes first, before any |.`,
          word,
        );
      }
      if (!piece) {
        throw new TemplateFault(unknownChange(word.value), word);
      }
      this.color(word, "change");
      const args = this.args();
      checkArgs(piece, args, word);
      expr = {
        kind: "change",
        piece,
        input: expr,
        args,
        start: word.start,
        end: this.here().end,
      };
    }
    return expr;
  }

  private value(): Expr {
    const next = this.peek();
    if (!next || next.kind === "sign") {
      throw new TemplateFault(
        next?.value === "|"
          ? "Put something before the |, like name."
          : "Something is missing here: a piece, a number, or text in quotes.",
        next ?? this.here(),
      );
    }
    this.at += 1;
    if (next.kind !== "word") {
      this.color(next, next.kind);
      return {
        kind: "text",
        value: next.value,
        start: next.start,
        end: next.end,
      };
    }

    const after = this.peek();
    const called = after?.kind === "sign" && after.value === "(";
    if (!called && this.saved.has(normalizeName(next.value))) {
      this.color(next, "saved");
      return {
        kind: "saved",
        name: normalizeName(next.value),
        start: next.start,
        end: next.end,
      };
    }

    const piece = findPiece(next.value);
    if (!piece) {
      // `{{ hello world }}`: most likely meant as text, not as a name.
      let last: Lexeme = next;
      while (this.peek()?.kind === "word") {
        last = this.peek()!;
        this.at += 1;
      }
      const phrase = this.lexemes
        .filter((l) => l.start >= next.start && l.end <= last.end)
        .map((l) => l.value)
        .join(" ");
      throw new TemplateFault(unknownMaker(phrase), {
        start: next.start,
        end: last.end,
      });
    }
    this.color(next, piece.kind);
    const args = this.args();
    if (piece.kind === "make") {
      checkArgs(piece, args, next);
      this.mock ||= piece.mock === true;
      return {
        kind: "make",
        piece,
        args,
        start: next.start,
        end: this.here().end,
      };
    }
    // `upper("text")` is the same as `"text" | upper`.
    const input = args.shift();
    if (!input) {
      throw new TemplateFault(
        `${piece.name} changes text, so it needs some first: {{ "text" | ${pieceCode(piece)} }}.`,
        next,
      );
    }
    checkArgs(piece, args, next);
    return {
      kind: "change",
      piece,
      input,
      args,
      start: next.start,
      end: this.here().end,
    };
  }

  private args(): Expr[] {
    if (!this.take("(")) return [];
    const open = this.here();
    const args: Expr[] = [];
    if (this.take(")")) return args;
    do args.push(this.pipeline());
    while (this.take(","));
    if (!this.take(")")) {
      const next = this.peek();
      throw next
        ? new TemplateFault("Put a comma between settings.", next)
        : new TemplateFault("Close this with a ).", open);
    }
    return args;
  }
}

function unknownMaker(phrase: string) {
  const close = phrase.includes(" ") ? undefined : closestPiece(phrase, "make");
  return close
    ? `There is no piece called ${phrase}. Did you mean ${close.name}? For plain text, use quotes: "${phrase}".`
    : `Put plain text in quotes: "${phrase}".`;
}

function unknownChange(name: string) {
  if (normalizeName(name) === REPEAT) {
    return "To say text again, use times: | times(3). repeat goes around whole lines.";
  }
  const close = closestPiece(name, "change");
  return close
    ? `There is no change called ${name}. Did you mean ${close.name}?`
    : `There is no change called ${name}. The guide lists them all.`;
}

/** Too few or too many settings, or text where a number belongs. */
function checkArgs(piece: StringPiece, args: Expr[], at: Span) {
  const params = piece.params ?? [];
  const least = params.filter((param) => !param.optional).length;
  if (args.length < least) {
    const missing = params[args.length].name;
    throw new TemplateFault(
      `${piece.name} needs a setting: ${missing}. Like ${pieceCode(piece)}.`,
      at,
    );
  }
  if (!piece.rest && args.length > params.length) {
    throw new TemplateFault(
      params.length
        ? `${piece.name} takes at most ${params.length} ${params.length === 1 ? "setting" : "settings"}: ${params.map((param) => param.name).join(", ")}.`
        : `${piece.name} takes no settings.`,
      args[params.length],
    );
  }
  args.forEach((arg, i) => {
    if (params[i]?.number) checkNumber(arg);
  });
}

/** Written-out settings are checked at once; worked-out ones on build. */
function checkNumber(arg: Expr) {
  if (arg.kind !== "text") return;
  try {
    toNumber(arg.value);
  } catch (error) {
    throw new TemplateFault((error as Error).message, arg);
  }
}

const isBlank = (text: string) => /^[ \t]*$/.test(text);
/** Nothing but blanks up to and including the line break. */
const LINE_REST = /[ \t]*(?:\r\n|\r|\n|$)/y;

/** Reads a template. Never throws: problems are listed in `errors`. */
export function parseTemplate(text: string): Template {
  const root: Node[] = [];
  const tags: TemplateTag[] = [];
  const tokens: TemplateToken[] = [];
  const errors: TemplateError[] = [];
  const savedNames = new Map<string, string>();
  const saved = new Set<string>();
  /** Open `repeat` blocks, innermost last. */
  const open: Extract<Node, { kind: "repeat" }>[] = [];
  let mock = false;
  /** Everything before this is already in a node. */
  let done = 0;

  const into = () => open.at(-1)?.body ?? root;
  const plain = (end: number) => {
    if (end > done) into().push({ kind: "plain", text: text.slice(done, end) });
  };

  let from = text.indexOf("{{");
  while (from !== -1) {
    const { lexemes, fault, end, closed } = readTag(text, from);
    const tag: Span = { start: from, end };
    const parser = new TagParser(lexemes, tag, saved);
    let read: ReturnType<TagParser["parse"]> | null = null;
    try {
      read = parser.parse();
      if (fault) throw fault;
    } catch (error) {
      if (!(error instanceof TemplateFault)) throw error;
      read = null;
      // An unreadable character explains more than what it led to.
      const { message, at } = fault ?? error;
      errors.push({ start: at.start, end: at.end, message });
    }
    tokens.push({ start: from, end: from + 2, kind: "brace" });
    tokens.push(...parser.tokens);
    if (closed) tokens.push({ start: end - 2, end, kind: "brace" });
    tags.push({
      ...tag,
      kind: read?.kind ?? "broken",
      empty: lexemes.length === 0,
      bodyEnd: lexemes.at(-1)?.end ?? from + 2,
    });
    mock ||= parser.mock;

    // Tags that print nothing take their whole line with them.
    let before = from;
    let after = end;
    if (read && read.kind !== "value") {
      const lineStart =
        Math.max(
          text.lastIndexOf("\n", from - 1),
          text.lastIndexOf("\r", from - 1),
        ) + 1;
      const rest = matchAt(LINE_REST, text, end);
      if (
        rest !== undefined &&
        lineStart >= done &&
        isBlank(text.slice(lineStart, from))
      ) {
        before = lineStart;
        after = end + rest.length;
      }
    }
    plain(before);
    done = after;

    if (read?.kind === "value") {
      into().push({ ...tag, kind: "value", expr: read.expr });
    } else if (read?.kind === "set") {
      into().push({
        ...tag,
        kind: "set",
        name: normalizeName(read.name),
        expr: read.expr,
      });
      saved.add(normalizeName(read.name));
      if (!savedNames.has(normalizeName(read.name))) {
        savedNames.set(normalizeName(read.name), read.name);
      }
    } else if (read?.kind === "repeat") {
      const node: Node = {
        ...tag,
        kind: "repeat",
        count: read.count,
        between: read.between,
        body: [],
      };
      into().push(node);
      open.push(node);
    } else if (read?.kind === "end" && !open.pop()) {
      errors.push({
        ...tag,
        message: "There is no repeat above for this to end.",
      });
    }
    from = text.indexOf("{{", Math.max(end, after));
  }
  plain(text.length);
  for (const { start, end } of open) {
    errors.push({
      start,
      end,
      message: "Say where this stops: add {{ end }} below.",
    });
  }
  return {
    nodes: root,
    tags,
    tokens,
    errors: errors.sort((a, b) => a.start - b.start),
    saved: [...savedNames.values()],
    mock,
  };
}

/* ── Formatting ──────────────────────────────────────────────────── */

/** Text as a quoted setting: `say "hi"` → `"say \"hi\""`. */
export function quoteText(text: string) {
  const escaped = text
    .replace(/["\\]/g, "\\$&")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/\t/g, "\\t");
  return `"${escaped}"`;
}

const SPACED: Record<Sign, string> = {
  "|": " | ",
  "=": " = ",
  ",": ", ",
  "(": "(",
  ")": ")",
};

/**
 * Tidies every tag: even spacing, names spelled as the guide spells them,
 * straight quotes. What the template makes stays the same: another name for
 * a piece is kept, and so is everything outside the braces. A tag with an
 * error is left as it is.
 *
 * @param template - `text`, already read.
 */
export function formatTemplate(text: string, template = parseTemplate(text)) {
  const kinds = new Map(template.tokens.map((t) => [t.start, t.kind]));
  const saved = new Map(
    template.saved.map((name) => [normalizeName(name), name]),
  );
  const word = (lexeme: Lexeme) => {
    const kind = kinds.get(lexeme.start);
    if (kind === "saved") {
      return saved.get(normalizeName(lexeme.value)) ?? lexeme.value;
    }
    return kind === "block"
      ? normalizeName(lexeme.value)
      : spellPiece(lexeme.value);
  };
  let out = "";
  let done = 0;
  for (const tag of template.tags) {
    if (tag.kind === "broken") continue;
    const body = readTag(text, tag.start).lexemes.map((lexeme) => {
      if (lexeme.kind === "sign") return SPACED[lexeme.value];
      if (lexeme.kind === "word") return word(lexeme);
      return /[“‘]/.test(text[lexeme.start])
        ? quoteText(lexeme.value)
        : text.slice(lexeme.start, lexeme.end);
    });
    out += `${text.slice(done, tag.start)}{{ ${body.join("")} }}`;
    done = tag.end;
  }
  return out + text.slice(done);
}

/* ── Building ────────────────────────────────────────────────────── */

/** A stretch of the result; one made by a tag says which tag. */
export type BuiltPiece = { text: string; from?: Span };

export type BuildOutcome =
  { ok: true; pieces: BuiltPiece[] } | { ok: false; error: TemplateError };

/** Pieces worked out before a build is stopped as a runaway. */
const MAX_STEPS = 500_000;

/**
 * Makes the text: `copies` times, each copy starting on a new line. Every random piece is
 * drawn afresh each time it is reached; `counter` goes on counting through
 * repeats and copies.
 */
export function buildTemplate(
  template: Template,
  { copies, faker, now }: { copies: number; faker: Faker | null; now: Date },
): BuildOutcome {
  const pieces: BuiltPiece[] = [];
  const uses = new Map<number, number>();
  let saved = new Map<string, string>();
  let size = 0;
  let steps = 0;

  const put = (text: string, at: Span, from?: Span) => {
    if (!text) return;
    size += text.length;
    if (size > MAX_OUTPUT) {
      throw new TemplateFault(
        `The result is too long. The limit is ${MAX_OUTPUT.toLocaleString("en-US")} characters.`,
        at,
      );
    }
    const last = pieces.at(-1);
    if (!from && last && !last.from) last.text += text;
    else pieces.push(from ? { text, from } : { text });
  };

  const step = (at: Span) => {
    steps += 1;
    if (steps > MAX_STEPS) {
      throw new TemplateFault(
        "This makes too many pieces. Lower the copies or a repeat.",
        at,
      );
    }
  };

  const work = (expr: Expr): string => {
    step(expr);
    if (expr.kind === "text") return expr.value;
    if (expr.kind === "saved") return saved.get(expr.name) ?? "";
    const input = expr.kind === "change" ? work(expr.input) : "";
    const args = new Args(expr.args.map(work));
    try {
      if (expr.kind === "change") return expr.piece.run(input, args);
      const used = uses.get(expr.start) ?? 0;
      uses.set(expr.start, used + 1);
      return expr.piece.run(args, { faker, now, uses: used });
    } catch (error) {
      throw new TemplateFault(
        error instanceof Error ? error.message : String(error),
        expr,
      );
    }
  };

  const run = (nodes: Node[]) => {
    for (const node of nodes) {
      if (node.kind === "plain") {
        put(node.text, { start: 0, end: 0 });
      } else if (node.kind === "value") {
        const { start, end } = node;
        put(work(node.expr), node, { start, end });
      } else if (node.kind === "set") {
        saved.set(node.name, work(node.expr));
      } else {
        const written = work(node.count);
        let times: number;
        try {
          times = new Args([written]).whole(0, 1, 0, MAX_COUNT);
        } catch (error) {
          throw new TemplateFault((error as Error).message, node.count);
        }
        for (let i = 0; i < times; i += 1) {
          step(node);
          if (i > 0 && node.between) put(work(node.between), node);
          run(node.body);
        }
      }
    }
  };

  try {
    for (let i = 0; i < copies; i += 1) {
      const text = pieces.at(-1)?.text;
      if (i > 0 && !text?.endsWith("\n")) put("\n", { start: 0, end: 0 });
      saved = new Map();
      run(template.nodes);
    }
    return { ok: true, pieces };
  } catch (error) {
    if (!(error instanceof TemplateFault)) throw error;
    const { message, at } = error;
    return { ok: false, error: { start: at.start, end: at.end, message } };
  }
}

/** 1-based line and column of an offset, as editors count them. */
export function lineColumn(text: string, offset: number) {
  const lines = text.slice(0, offset).split(/\r\n|\r|\n/);
  return { line: lines.length, column: lines[lines.length - 1].length + 1 };
}
