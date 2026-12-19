import "@/styles/code-block.css";

import { LanguageDescription, type LanguageSupport } from "@codemirror/language";
import { highlightCode } from "@lezer/highlight";
import {
  IconCheck,
  IconCopy,
  IconTextWrap,
} from "@tabler/icons-react";
import * as React from "react";
import { StyleModule } from "style-mod";

import { IconSwap } from "@/components/craft/swap";
import { CODE_HIGHLIGHT } from "@/features/editors/code-mirror-theme";
import { cn } from "@/lib/cn";

const COPIED_MS = 1600;

/** Parsers by fence language, each loaded once (null: not known). */
const supports = new Map<string, Promise<LanguageSupport | null>>();

function loadSupport(language: string) {
  let loading = supports.get(language);
  if (!loading) {
    loading = import("@codemirror/language-data")
      .then(({ languages }) => {
        const found = LanguageDescription.matchLanguageName(
          languages,
          language,
          true,
        );
        return found ? (found.support ?? found.load()) : null;
      })
      .catch(() => {
        supports.delete(language);
        return null;
      });
    supports.set(language, loading);
  }
  return loading;
}

let styleMounted = false;

/** The token colours' stylesheet, which CodeMirror mounts only for its own editors. */
function mountHighlightStyle() {
  if (styleMounted || !CODE_HIGHLIGHT.module) return;
  StyleModule.mount(document, CODE_HIGHLIGHT.module);
  styleMounted = true;
}

type Piece = { text: string; className: string };

/** `code` split into coloured pieces; line breaks are pieces of `\n`. */
function highlight(code: string, support: LanguageSupport): Piece[] {
  const pieces: Piece[] = [];
  const tree = support.language.parser.parse(code);
  highlightCode(
    code,
    tree,
    CODE_HIGHLIGHT,
    (text, className) => pieces.push({ text, className }),
    () => pieces.push({ text: "\n", className: "" }),
  );
  return pieces;
}

/** A display name for a fence language: `ts` → TypeScript. */
function languageName(language: string, support: LanguageSupport | null) {
  if (!language) return "Plain text";
  return support?.language.name
    ? support.language.name.replace(/^\w/, (c) => c.toUpperCase())
    : language;
}

/**
 * A fenced code block in a chat reply or an Ask AI answer, made to look
 * like the note editor's code block (`CodeBlockEditor`): a slim header with
 * the language, line count, wrap and copy, over the code in the same token
 * colours. Read-only.
 *
 * @remarks
 * Status: stable — Type: display block
 *
 * State & behavior: the language's parser loads on first use (from
 * `@codemirror/language-data`); until then, or for a language it does not
 * know, the code shows uncoloured. Colouring runs on every change, so a
 * reply still streaming in stays coloured. Wrap and "copied" are local.
 *
 * Accessibility: header controls are native buttons with names; wrap sets
 * `aria-pressed`; the copied state is announced through a live region.
 *
 * Test ids: `chat-code-block`, `chat-code-block-wrap-button`,
 * `chat-code-block-copy-button`.
 *
 * CSS block: `code-block` (`src/styles/code-block.css`), shared with the
 * note editor.
 *
 * Dependencies: `@codemirror/language`, `@codemirror/language-data`,
 * `@lezer/highlight`, `style-mod`.
 *
 * @example
 * ```tsx
 * <ChatCodeBlock code={"const a = 1;"} language="ts" />
 * ```
 */
export function ChatCodeBlock({ code, language }: ChatCodeBlockProps) {
  const [support, setSupport] = React.useState<LanguageSupport | null>(null);
  const [wrapped, setWrapped] = React.useState(true);
  const [copied, setCopied] = React.useState(false);
  const lineCount = code.split("\n").length;

  React.useEffect(() => {
    if (!language) return;
    let live = true;
    void loadSupport(language).then((found) => {
      if (!live) return;
      if (found) mountHighlightStyle();
      setSupport(found);
    });
    return () => {
      live = false;
    };
  }, [language]);

  React.useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const pieces = React.useMemo(() => {
    if (!support) return null;
    try {
      return highlight(code, support);
    } catch {
      return null;
    }
  }, [code, support]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className={cn("code-block", !wrapped && "code-block--unwrapped")}
      data-testid="chat-code-block"
    >
      <div className="code-block__header">
        <span className="code-block__label">
          {languageName(language, support)}
        </span>
        <span className="code-block__count">
          {lineCount} {lineCount === 1 ? "line" : "lines"}
        </span>
        <button
          type="button"
          className={cn(
            "code-block__action",
            wrapped && "code-block__action--active",
          )}
          title="Wrap long lines"
          aria-label="Wrap long lines"
          aria-pressed={wrapped}
          data-testid="chat-code-block-wrap-button"
          onClick={() => setWrapped((on) => !on)}
        >
          <IconTextWrap className="code-block__icon" aria-hidden />
        </button>
        <button
          type="button"
          className={cn(
            "code-block__action",
            copied && "code-block__action--done",
          )}
          title="Copy code"
          aria-label="Copy code"
          data-testid="chat-code-block-copy-button"
          onClick={() => void copy()}
        >
          <IconSwap id={copied ? "done" : "copy"}>
            {copied ? (
              <IconCheck className="code-block__icon" aria-hidden />
            ) : (
              <IconCopy className="code-block__icon" aria-hidden />
            )}
          </IconSwap>
        </button>
        <span className="code-block__status" role="status">
          {copied ? "Copied" : ""}
        </span>
      </div>
      <div className="code-block__body">
        <pre className="code-block__pre">
          {pieces
            ? pieces.map((piece, i) =>
                piece.className ? (
                  <span key={i} className={piece.className}>
                    {piece.text}
                  </span>
                ) : (
                  piece.text
                ),
              )
            : code}
        </pre>
      </div>
    </div>
  );
}

export type ChatCodeBlockProps = {
  /** The code, without the fence lines. */
  code: string;
  /** The fence's language tag (`ts`, `python`); empty for plain text. */
  language: string;
};
