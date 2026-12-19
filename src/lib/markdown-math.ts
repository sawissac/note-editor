/**
 * LaTeX math in Markdown, for notes (MDXEditor) and chat replies
 * (react-markdown) alike: `$…$` in a sentence, `$$…$$` for a formula on its
 * own, and a `$$` line above and below for a longer one.
 *
 * The nodes are those of `mdast-util-math`. The tokenizers are ours, because
 * `micromark-extension-math` reads "$5 or x$" as math, ends `$\$5$` at the
 * escaped dollar, and lets `$$` + `x$$` swallow the rest of the file.
 */
import {
  type InlineMath,
  mathFromMarkdown,
  mathToMarkdown,
} from "mdast-util-math";
import type {
  Code,
  Construct,
  Extension as SyntaxExtension,
  State,
  Token,
} from "micromark-util-types";

declare module "micromark-util-types" {
  interface TokenTypeMap {
    mathFlow: "mathFlow";
    mathFlowFence: "mathFlowFence";
    mathFlowFenceSequence: "mathFlowFenceSequence";
    mathFlowValue: "mathFlowValue";
    mathText: "mathText";
    mathTextData: "mathTextData";
    mathTextSequence: "mathTextSequence";
  }
}

declare module "mdast-util-math" {
  interface InlineMathData {
    /** Written `$$…$$`: centred on a line of its own. */
    display?: boolean;
  }
}

type FromMarkdownExtension = ReturnType<typeof mathFromMarkdown>;
type ToMarkdownExtension = ReturnType<typeof mathToMarkdown>;
type ToMarkdownHandle = NonNullable<
  NonNullable<ToMarkdownExtension["handlers"]>["inlineMath"]
>;

const DOLLAR = 36;
const BACKSLASH = 92;
const SPACE = 32;

/** micromark's codes: null is the end, below -2 a line ending, -1/-2 a tab. */
const isEnd = (code: Code): code is null | -5 | -4 | -3 =>
  code === null || code < -2;
const isSpace = (code: Code) => code === null || code < 0 || code === SPACE;
const isDigit = (code: Code) => code !== null && code >= 48 && code <= 57;

/**
 * `$…$` and `$$…$$` inside a paragraph. A single dollar follows Pandoc's
 * rule, so prices stay text: no space just inside either dollar, and no digit
 * right after the closing one.
 */
const mathText: Construct = {
  name: "mathText",
  previous(code) {
    return (
      code !== DOLLAR || this.events.at(-1)?.[1].type === "characterEscape"
    );
  },
  tokenize(effects, ok, nok) {
    let size = 0;
    let closing = 0;
    let last: Code = null;
    let sequence: Token;
    return start;

    function start(code: Code) {
      effects.enter("mathText");
      effects.enter("mathTextSequence");
      return open(code);
    }
    function open(code: Code): State | undefined {
      if (code === DOLLAR) {
        if (size === 2) return nok(code);
        effects.consume(code);
        size++;
        return open;
      }
      if (code === null || (size === 1 && isSpace(code))) return nok(code);
      effects.exit("mathTextSequence");
      return between(code);
    }
    function between(code: Code): State | undefined {
      if (code === null) return nok(code);
      if (isEnd(code)) {
        effects.enter("lineEnding");
        effects.consume(code);
        effects.exit("lineEnding");
        last = SPACE;
        return between;
      }
      if (code === DOLLAR) {
        sequence = effects.enter("mathTextSequence");
        closing = 0;
        return close(code);
      }
      effects.enter("mathTextData");
      return data(code);
    }
    function data(code: Code): State | undefined {
      if (isEnd(code) || code === DOLLAR) {
        effects.exit("mathTextData");
        return between(code);
      }
      effects.consume(code);
      last = code;
      return code === BACKSLASH ? escaped : data;
    }
    /** After a backslash: `\$` is a dollar sign, not the end. */
    function escaped(code: Code): State | undefined {
      if (isEnd(code)) return data(code);
      effects.consume(code);
      last = BACKSLASH;
      return data;
    }
    function close(code: Code): State | undefined {
      if (code === DOLLAR && closing < size) {
        effects.consume(code);
        closing++;
        return close;
      }
      const ends =
        closing === size &&
        code !== DOLLAR &&
        (size === 2 || (!isSpace(last) && !isDigit(code)));
      if (ends) {
        effects.exit("mathTextSequence");
        effects.exit("mathText");
        return ok(code);
      }
      if (size === 1) return nok(code);
      /** A lone `$` inside `$$…$$`, as in `\text{$x$}`. */
      sequence.type = "mathTextData";
      last = DOLLAR;
      return data(code);
    }
  },
};

/** The next line, unless it belongs to an outer block (a lazy line). */
const nextLine: Construct = {
  partial: true,
  tokenize(effects, ok, nok) {
    const { parser } = this;
    const now = () => this.now();
    return (code) => {
      if (code === null) return nok(code);
      effects.enter("lineEnding");
      effects.consume(code);
      effects.exit("lineEnding");
      return (next) => (parser.lazy[now().line] ? nok(next) : ok(next));
    };
  },
};

/** `$$` (at least `min` dollars) with nothing after it on the line. */
const closingFence = (min: number): Construct => ({
  partial: true,
  tokenize(effects, ok, nok) {
    let size = 0;
    return (code) => {
      effects.enter("mathFlowFence");
      effects.enter("mathFlowFenceSequence");
      return dollars(code);
    };
    function dollars(code: Code): State | undefined {
      if (code === DOLLAR) {
        effects.consume(code);
        size++;
        return dollars;
      }
      if (size < min) return nok(code);
      effects.exit("mathFlowFenceSequence");
      return after(code);
    }
    function after(code: Code): State | undefined {
      if (isEnd(code)) {
        effects.exit("mathFlowFence");
        return ok(code);
      }
      if (!isSpace(code)) return nok(code);
      effects.consume(code);
      return after;
    }
  },
});

/**
 * A block between `$$` lines. The closing dollars may also sit at the end of
 * the last line of the formula. `$$x$$` on one line is {@link mathText}.
 */
const mathFlow: Construct = {
  name: "mathFlow",
  concrete: true,
  tokenize(effects, ok, nok) {
    const interrupt = this.interrupt;
    const tail = this.events.at(-1);
    const indent =
      tail?.[1].type === "linePrefix"
        ? tail[2].sliceSerialize(tail[1], true).length
        : 0;
    let size = 0;
    let stripped = 0;
    return start;

    function start(code: Code) {
      effects.enter("mathFlow");
      effects.enter("mathFlowFence");
      effects.enter("mathFlowFenceSequence");
      return open(code);
    }
    function open(code: Code): State | undefined {
      if (code === DOLLAR) {
        effects.consume(code);
        size++;
        return open;
      }
      if (size < 2) return nok(code);
      effects.exit("mathFlowFenceSequence");
      return afterOpen(code);
    }
    function afterOpen(code: Code): State | undefined {
      if (isEnd(code)) {
        effects.exit("mathFlowFence");
        return interrupt ? ok(code) : lineEnd(code);
      }
      if (!isSpace(code)) return nok(code);
      effects.consume(code);
      return afterOpen;
    }
    function lineEnd(code: Code) {
      return effects.attempt(nextLine, lineStart, done)(code);
    }
    function lineStart(code: Code) {
      stripped = 0;
      return prefix(code);
    }
    /** Drops as much indent as the opening `$$` had. */
    function prefix(code: Code): State | undefined {
      if (code === SPACE && stripped < indent) {
        if (!stripped) effects.enter("linePrefix");
        effects.consume(code);
        stripped++;
        return prefix;
      }
      if (stripped) effects.exit("linePrefix");
      return content(code);
    }
    function content(code: Code): State | undefined {
      if (code === null) return done(code);
      if (isEnd(code)) return lineEnd(code);
      return code === DOLLAR
        ? effects.attempt(closingFence(size), done, value)(code)
        : value(code);
    }
    function value(code: Code): State | undefined {
      effects.enter("mathFlowValue");
      effects.consume(code);
      return code === BACKSLASH ? escaped : inValue;
    }
    function inValue(code: Code): State | undefined {
      if (isEnd(code) || code === DOLLAR) {
        effects.exit("mathFlowValue");
        return content(code);
      }
      effects.consume(code);
      return code === BACKSLASH ? escaped : inValue;
    }
    function escaped(code: Code): State | undefined {
      if (isEnd(code)) return inValue(code);
      effects.consume(code);
      return inValue;
    }
    function done(code: Code) {
      effects.exit("mathFlow");
      return ok(code);
    }
  },
};

/** micromark syntax for math. */
export const mathSyntax: SyntaxExtension = {
  flow: { [DOLLAR]: mathFlow },
  text: { [DOLLAR]: mathText },
};

/** A formula in a sentence, or a centred one when `display`. */
export function inlineMathNode(value: string, display: boolean): InlineMath {
  return {
    type: "inlineMath",
    value,
    data: {
      display,
      hName: "code",
      hProperties: { className: [display ? "math-display" : "math-inline"] },
      hChildren: [{ type: "text", value }],
    },
  };
}

const libraryReader = mathFromMarkdown();

/** Syntax tokens to mdast (`math`, `inlineMath`). */
export const mathReader: FromMarkdownExtension = {
  enter: libraryReader.enter,
  exit: {
    ...libraryReader.exit,
    mathText(token) {
      const value = this.resume().trim();
      const display = this.sliceSerialize(token).startsWith("$$");
      Object.assign(
        this.stack[this.stack.length - 1],
        inlineMathNode(value, display),
      );
      this.exit(token);
    },
  },
};

/** `tex` made safe between dollars, so it reads back as the same formula. */
function texBetweenDollars(tex: string, display: boolean, inTable: boolean) {
  let safe = tex
    .trim()
    .replace(/\s*\n\s*/g, " ")
    /** A lone backslash at the end would escape the closing dollar. */
    .replace(/(^|[^\\])((?:\\\\)*)\\$/, "$1$2")
    .replace(/\\[\s\S]|\$+/g, (found) => {
      if (found[0] === "\\" || (display && found === "$")) return found;
      return found.replaceAll("$", "\\$");
    })
    .trim();
  if (inTable) {
    /** A bare `|` would end the table cell. */
    safe = safe.replace(/\\[\s\S]|\|/g, (found) =>
      found === "|" ? "\\vert " : found,
    );
  }
  if (safe.startsWith("$")) safe = ` ${safe}`;
  if (safe.endsWith("$") && !safe.endsWith("\\$")) safe = `${safe} `;
  return safe;
}

const writeInlineMath: ToMarkdownHandle = (node: InlineMath, _, state) => {
  const display = node.data?.display ?? false;
  const tex = texBetweenDollars(
    node.value,
    display,
    state.stack.includes("tableCell"),
  );
  if (!tex) return "";
  const fence = display ? "$$" : "$";
  return `${fence}${tex}${fence}`;
};
(writeInlineMath as ToMarkdownHandle & { peek: () => string }).peek = () => "$";

/**
 * mdast to Markdown. Only a dollar sign that could end a formula is escaped,
 * so "costs $5" is saved as written.
 */
export const mathWriter: ToMarkdownExtension = {
  handlers: { ...mathToMarkdown().handlers, inlineMath: writeInlineMath },
  unsafe: [
    {
      character: "$",
      before: "(?<=\\S)",
      after: "(?=\\D|$)",
      inConstruct: "phrasing",
    },
    { character: "$", after: "(?=\\$)", inConstruct: "phrasing" },
    { character: "$", before: "(?<=\\$)", inConstruct: "phrasing" },
  ],
};

type Parent = { children?: Parent[] };
type Located = Parent & {
  type?: string;
  lang?: string | null;
  data?: object;
  position?: { start: { offset?: number }; end: { offset?: number } };
};

/**
 * remark plugin for react-markdown. Formulas come out as `<code>` with the
 * class `math-inline` or `math-display`; blocks as a `language-math` fence,
 * with `math-open` too while the closing fence has not arrived.
 */
export function remarkTexMath(this: { data(): object }) {
  const data = this.data() as {
    micromarkExtensions?: unknown[];
    fromMarkdownExtensions?: unknown[];
  };
  (data.micromarkExtensions ??= []).push(mathSyntax);
  (data.fromMarkdownExtensions ??= []).push(mathReader);
  return (tree: object, file: { toString(): string }) => {
    const source = file.toString();
    const visit = (node: Located) => {
      if (node.type === "math" || (node.type === "code" && node.lang === "math")) {
        const raw = source.slice(
          node.position?.start.offset,
          node.position?.end.offset,
        );
        if (!/\n[\s\S]*(?:\$\$|`{3}|~{3})[ \t]*$/.test(raw)) {
          const className = ["language-math", "math-open"];
          node.data =
            node.type === "code"
              ? { hProperties: { className } }
              : {
                  ...node.data,
                  hChildren: [
                    {
                      type: "element",
                      tagName: "code",
                      properties: { className },
                      children: [
                        {
                          type: "text",
                          value: (node as { value?: string }).value ?? "",
                        },
                      ],
                    },
                  ],
                };
        }
      }
      node.children?.forEach(visit);
    };
    visit(tree);
  };
}

/** `$…$` or `$$…$$` ending at the caret, by the rules of {@link mathText}. */
const TYPED_INLINE = String.raw`(?<![\\$])\$(?![\s$])((?:\\.|[^\\$])*?(?:\\.|[^\\$\s]))\$`;
const TYPED_DISPLAY = String.raw`(?<![\\$])\$\$((?:\\.|[^\\$])+)\$\$`;
/** Group 1 is a display formula, group 2 one in the sentence. */
export const TYPED_MATH = new RegExp(`(?:${TYPED_DISPLAY}|${TYPED_INLINE})$`);

/** LaTeX environments that are math and that KaTeX can draw. */
const MATH_ENVIRONMENT =
  /^\s*\\begin\{(?:[pbBvV]?matrix|smallmatrix|aligned|align|alignat|gathered|gather|equation|cases|rcases|array|split)\*?\}/;

/** Inline code and `\\` are skipped; `\[…\]` and `\(…\)` are captured. */
const TEX_DELIMITERS =
  /(?<!`)(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)|\\\\|\\\[((?:(?!\n[ \t]*\n)[\s\S])*?)\\\]|\\\(((?:(?!\n[ \t]*\n)[\s\S])*?)\\\)/g;

function dollarsForDelimiters(text: string) {
  return text.replace(
    TEX_DELIMITERS,
    (
      all: string,
      _ticks: string | undefined,
      block: string | undefined,
      inline: string | undefined,
      offset: number,
    ) => {
      const tex = block ?? inline;
      if (!tex?.trim()) return all;
      const before = text.slice(text.lastIndexOf("\n", offset - 1) + 1, offset);
      const lineBreak = before.includes(">") ? /\s*\n[ \t>]*/g : /\s*\n\s*/g;
      const oneLine = tex.trim().replace(lineBreak, " ");
      if (block === undefined) {
        return /(?<!\\)\$/.test(tex) ? all : `$${oneLine}$`;
      }
      const ownLines =
        tex.includes("\n") &&
        !before.trim() &&
        /^[ \t]*(?:\n|$)/.test(text.slice(offset + all.length));
      if (!ownLines) return `$$${oneLine}$$`;
      const body = /^[ \t]*\n/.test(tex)
        ? tex.replace(/^[ \t]*\n/, "")
        : before + tex.trimStart();
      return `$$\n${body.trimEnd()}\n${before}$$`;
    },
  );
}

/**
 * AI-written Markdown with its math in the form Bento reads: `\(…\)` and
 * `\[…\]` become dollars, and a LaTeX or unnamed code fence that holds only
 * a math environment becomes a `math` one. Other code is left alone.
 */
export function normalizeMath(markdown: string) {
  const out: string[] = [];
  let prose: string[] = [];
  let code: string[] = [];
  let fence = "";
  const flush = () => {
    if (prose.length) out.push(dollarsForDelimiters(prose.join("\n")));
    prose = [];
  };
  for (const line of markdown.split("\n")) {
    const mark = /^\s*(`{3,}|~{3,})(.*)$/.exec(line);
    if (!fence) {
      if (mark && !(mark[1][0] === "`" && mark[2].includes("`"))) {
        flush();
        fence = mark[1];
        code = [line];
      } else {
        prose.push(line);
      }
      continue;
    }
    code.push(line);
    if (!mark?.[1].startsWith(fence) || mark[2].trim()) continue;
    if (
      /^\s*(?:`+|~+)[ \t]*(?:latex|tex)?[ \t]*$/i.test(code[0]) &&
      MATH_ENVIRONMENT.test(code.slice(1, -1).join("\n"))
    ) {
      code[0] = code[0].replace(/(`+|~+).*$/, "$1math");
    }
    out.push(...code);
    fence = "";
    code = [];
  }
  flush();
  out.push(...code);
  return out.join("\n");
}
